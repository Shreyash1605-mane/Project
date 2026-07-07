"""KPI dashboards, reports (FR12), and energy analytics (FR9)."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Alert, Machine, MachineStatus, ProductionLine, Sensor, Telemetry, User
from ..schemas import KpiSummary

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/kpis", response_model=KpiSummary)
def kpis(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    machines = db.query(Machine).all()
    total = len(machines)
    by_status = {s: 0 for s in MachineStatus}
    for m in machines:
        by_status[m.status] += 1
    avg_health = round(sum(m.health_score for m in machines) / total, 1) if total else 0.0
    active_alerts = db.query(func.count(Alert.id)).filter(Alert.acknowledged.is_(False)).scalar() or 0

    # OEE ~ availability * performance * quality (approximated from health + status).
    availability = (by_status[MachineStatus.healthy] + by_status[MachineStatus.degraded]) / total if total else 0
    performance = avg_health / 100.0
    quality = 0.98
    oee = round(availability * performance * quality * 100, 1)

    lines = db.query(ProductionLine).all()
    throughput = round(sum(ln.target_throughput * (avg_health / 100.0) for ln in lines), 1)

    energy_today = _energy_today(db)

    return KpiSummary(
        total_machines=total,
        healthy=by_status[MachineStatus.healthy],
        degraded=by_status[MachineStatus.degraded],
        critical=by_status[MachineStatus.critical],
        offline=by_status[MachineStatus.offline],
        active_alerts=int(active_alerts),
        avg_health=avg_health,
        oee=oee,
        energy_kwh_today=energy_today,
        throughput_units_hour=throughput,
    )


def _energy_today(db: Session) -> float:
    since = datetime.now(UTC) - timedelta(hours=24)
    power_sensor_ids = [s.id for s in db.query(Sensor).filter(Sensor.metric == "power").all()]
    if not power_sensor_ids:
        return 0.0
    avg_power = (
        db.query(func.avg(Telemetry.value))
        .filter(Telemetry.sensor_id.in_(power_sensor_ids), Telemetry.ts >= since)
        .scalar()
    )
    if avg_power is None:
        # No telemetry yet: estimate from sensor nominal values.
        noms = db.query(func.avg(Sensor.nominal)).filter(Sensor.metric == "power").scalar() or 0.0
        avg_power = noms
    return round(float(avg_power) * len(power_sensor_ids) * 24.0, 1)


@router.get("/energy")
def energy_breakdown(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    """Per-line energy consumption estimate for the last 24h."""
    lines = db.query(ProductionLine).all()
    out = []
    for line in lines:
        machine_ids = [m.id for m in db.query(Machine).filter(Machine.line_id == line.id).all()]
        power_sensors = (
            db.query(Sensor)
            .filter(Sensor.machine_id.in_(machine_ids or [-1]), Sensor.metric == "power")
            .all()
        )
        since = datetime.now(UTC) - timedelta(hours=24)
        total = 0.0
        for s in power_sensors:
            avg = (
                db.query(func.avg(Telemetry.value))
                .filter(Telemetry.sensor_id == s.id, Telemetry.ts >= since)
                .scalar()
            )
            total += float(avg if avg is not None else s.nominal) * 24.0
        out.append({"line": line.name, "energy_kwh": round(total, 1), "machines": len(machine_ids)})
    return {"period_hours": 24, "lines": out}


@router.get("/summary")
def report_summary(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    """A compact report combining KPIs, worst assets, and recent alerts."""
    k = kpis(db)  # type: ignore[arg-type]
    worst = (
        db.query(Machine).order_by(Machine.health_score.asc()).limit(5).all()
    )
    recent_alerts = db.query(Alert).order_by(Alert.created_at.desc()).limit(10).all()
    return {
        "generated_at": datetime.now(UTC),
        "kpis": k,
        "worst_assets": [
            {"name": m.name, "health": m.health_score, "status": m.status.value, "rul_days": m.rul_days}
            for m in worst
        ],
        "recent_alerts": [
            {"title": a.title, "severity": a.severity.value, "created_at": a.created_at} for a in recent_alerts
        ],
    }
