"""Telemetry ingestion (FR3) and history queries."""
from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..ai.anomaly import detect_anomalies
from ..ai.forecast import forecast_series
from ..auth import get_current_user
from ..database import get_db
from ..models import Sensor, Telemetry, User
from ..schemas import TelemetryIngest, TelemetryPoint

router = APIRouter(prefix="/api/telemetry", tags=["telemetry"])


@router.post("/ingest", response_model=TelemetryPoint)
def ingest(body: TelemetryIngest, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    """REST ingestion endpoint (mirrors the MQTT path used by the simulator)."""
    sensor = db.get(Sensor, body.sensor_id)
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")
    point = Telemetry(
        sensor_id=sensor.id,
        machine_id=sensor.machine_id,
        ts=datetime.now(UTC),
        value=body.value,
    )
    db.add(point)
    db.commit()
    db.refresh(point)
    return point


@router.get("/sensor/{sensor_id}", response_model=list[TelemetryPoint])
def sensor_history(
    sensor_id: int,
    limit: int = 100,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (
        db.query(Telemetry)
        .filter(Telemetry.sensor_id == sensor_id)
        .order_by(Telemetry.id.desc())
        .limit(min(limit, 500))
        .all()
    )
    return list(reversed(rows))


@router.get("/machine/{machine_id}", response_model=list[TelemetryPoint])
def machine_history(
    machine_id: int,
    limit: int = 200,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (
        db.query(Telemetry)
        .filter(Telemetry.machine_id == machine_id)
        .order_by(Telemetry.id.desc())
        .limit(min(limit, 1000))
        .all()
    )
    return list(reversed(rows))


@router.get("/sensor/{sensor_id}/anomalies")
def sensor_anomalies(
    sensor_id: int,
    limit: int = 200,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (
        db.query(Telemetry)
        .filter(Telemetry.sensor_id == sensor_id)
        .order_by(Telemetry.id.desc())
        .limit(min(limit, 500))
        .all()
    )
    rows = list(reversed(rows))
    values = [r.value for r in rows]
    anomalies = detect_anomalies(values)
    return {
        "sensor_id": sensor_id,
        "count": len(anomalies),
        "anomalies": [
            {
                "ts": rows[a.index].ts,
                "value": a.value,
                "score": round(a.score, 3),
                "reason": a.reason,
            }
            for a in anomalies
        ],
    }


@router.get("/sensor/{sensor_id}/forecast")
def sensor_forecast(
    sensor_id: int,
    horizon: int = 12,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (
        db.query(Telemetry)
        .filter(Telemetry.sensor_id == sensor_id)
        .order_by(Telemetry.id.desc())
        .limit(100)
        .all()
    )
    values = [r.value for r in reversed(rows)]
    return {"sensor_id": sensor_id, "horizon": horizon, "forecast": forecast_series(values, horizon)}
