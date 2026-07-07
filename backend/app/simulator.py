"""IoT telemetry simulator.

Runs as a background asyncio task. On each tick it generates realistic readings
for every sensor, persists a rolling window to the DB, recomputes machine health
and RUL via the AI engine, raises alerts on threshold breaches, and broadcasts
the batch to connected WebSocket clients.
"""
from __future__ import annotations

import asyncio
import math
import random
from datetime import UTC, datetime

from sqlalchemy import delete
from sqlalchemy.orm import Session

from .ai.rul import estimate_rul, failure_probability, health_from_sensors, recommend_action
from .config import settings
from .database import SessionLocal
from .models import (
    Alert,
    AlertSeverity,
    Machine,
    MachineStatus,
    Sensor,
    Telemetry,
)
from .ws import manager

_MAX_ROWS_PER_SENSOR = 200
_tick = 0


def _simulate_value(sensor: Sensor, machine: Machine, tick: int) -> float:
    """Generate a plausible reading with diurnal drift, noise, and slow wear."""
    phase = tick / 30.0
    base = sensor.nominal
    amplitude = max(1.0, (sensor.warn_threshold - sensor.nominal) * 0.4)
    seasonal = amplitude * math.sin(phase + sensor.id)
    noise = random.gauss(0, amplitude * 0.25)
    # Machines with lower health trend upward toward critical.
    wear = (100.0 - machine.health_score) / 100.0 * (sensor.crit_threshold - sensor.nominal) * 0.5
    value = base + seasonal + noise + wear
    return round(value, 2)


def _severity_for(sensor: Sensor, value: float) -> AlertSeverity | None:
    if value >= sensor.crit_threshold:
        return AlertSeverity.critical
    if value >= sensor.warn_threshold:
        return AlertSeverity.warning
    return None


def tick_once(db: Session) -> dict:
    """Execute a single simulation step and return the broadcast payload."""
    global _tick
    _tick += 1
    now = datetime.now(UTC)

    machines = db.query(Machine).all()
    sensors_by_machine: dict[int, list[Sensor]] = {}
    for s in db.query(Sensor).all():
        sensors_by_machine.setdefault(s.machine_id, []).append(s)

    updates: list[dict] = []
    new_alerts: list[dict] = []

    for machine in machines:
        sensors = sensors_by_machine.get(machine.id, [])
        readings = []
        latest_for_health = []
        for sensor in sensors:
            value = _simulate_value(sensor, machine, _tick)
            db.add(Telemetry(sensor_id=sensor.id, machine_id=machine.id, ts=now, value=value))
            readings.append(
                {
                    "sensor_id": sensor.id,
                    "metric": sensor.metric,
                    "unit": sensor.unit,
                    "value": value,
                    "warn": sensor.warn_threshold,
                    "crit": sensor.crit_threshold,
                }
            )
            latest_for_health.append(
                {
                    "metric": sensor.metric,
                    "value": value,
                    "nominal": sensor.nominal,
                    "crit_threshold": sensor.crit_threshold,
                }
            )
            severity = _severity_for(sensor, value)
            if severity is not None and random.random() < 0.15:
                alert = Alert(
                    machine_id=machine.id,
                    severity=severity,
                    title=f"{sensor.metric.title()} {severity.value} on {machine.name}",
                    message=(
                        f"{sensor.name} read {value}{sensor.unit} "
                        f"(threshold {sensor.warn_threshold}{sensor.unit})."
                    ),
                )
                db.add(alert)
                new_alerts.append(
                    {
                        "machine_id": machine.id,
                        "severity": severity.value,
                        "title": alert.title,
                        "message": alert.message,
                    }
                )

        # Recompute health/RUL via AI engine.
        health = health_from_sensors(latest_for_health)
        # Smooth transitions.
        machine.health_score = round(0.85 * machine.health_score + 0.15 * health, 1)
        machine.rul_days = estimate_rul(machine.health_score)
        machine.status = _status_from_health(machine.health_score)

        updates.append(
            {
                "machine_id": machine.id,
                "name": machine.name,
                "status": machine.status.value,
                "health_score": machine.health_score,
                "rul_days": machine.rul_days,
                "failure_probability": failure_probability(machine.health_score),
                "recommended_action": recommend_action(machine.health_score, machine.rul_days),
                "readings": readings,
            }
        )

    db.commit()
    _prune(db)

    return {
        "type": "telemetry_batch",
        "ts": now.isoformat(),
        "machines": updates,
        "alerts": new_alerts,
    }


def _status_from_health(health: float) -> MachineStatus:
    if health >= 80:
        return MachineStatus.healthy
    if health >= 55:
        return MachineStatus.degraded
    if health > 0:
        return MachineStatus.critical
    return MachineStatus.offline


def _prune(db: Session) -> None:
    """Keep the telemetry table bounded so the demo DB stays small."""
    if _tick % 25 != 0:
        return
    for (sensor_id,) in db.query(Sensor.id).all():
        rows = (
            db.query(Telemetry.id)
            .filter(Telemetry.sensor_id == sensor_id)
            .order_by(Telemetry.id.desc())
            .offset(_MAX_ROWS_PER_SENSOR)
            .all()
        )
        if rows:
            ids = [r[0] for r in rows]
            db.execute(delete(Telemetry).where(Telemetry.id.in_(ids)))
    db.commit()


async def run_simulator() -> None:
    """Background loop; cancelled on app shutdown."""
    while True:
        try:
            db = SessionLocal()
            try:
                payload = tick_once(db)
            finally:
                db.close()
            await manager.broadcast(payload)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            print(f"[simulator] tick error: {exc}")
        await asyncio.sleep(settings.telemetry_interval_seconds)
