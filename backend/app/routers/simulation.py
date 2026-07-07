"""What-if scenario simulation (FR10) and production bottleneck prediction (FR8)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..database import get_db
from ..models import Machine, ProductionLine, Role, Simulation, User
from ..schemas import SimulationRequest, SimulationResult

router = APIRouter(prefix="/api/simulation", tags=["simulation"])

# Approximate power draw per machine-hour used for energy projection.
_KWH_PER_MACHINE_HOUR = 12.0


@router.post("/run", response_model=SimulationResult)
def run_simulation(
    body: SimulationRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.planner, Role.manager, Role.executive)),
):
    line = db.get(ProductionLine, body.line_id)
    if not line:
        raise HTTPException(status_code=404, detail="Production line not found")

    machines = db.query(Machine).filter(Machine.line_id == line.id).all()
    if not machines:
        raise HTTPException(status_code=400, detail="Line has no machines")

    machine_count = len(machines) + max(0, body.added_machines)
    baseline = line.target_throughput

    # Effective capacity is limited by the least-healthy machine (the bottleneck).
    healths = [m.health_score for m in machines]
    bottleneck_idx = min(range(len(machines)), key=lambda i: healths[i])
    bottleneck = machines[bottleneck_idx]
    avg_health = sum(healths) / len(healths) / 100.0

    uptime_fraction = max(0.0, 1.0 - body.downtime_hours / 24.0)
    capacity_scale = (machine_count / len(machines))
    projected = baseline * body.throughput_multiplier * avg_health * uptime_fraction * capacity_scale
    projected = round(projected, 1)

    utilization = round(min(1.0, projected / (baseline * capacity_scale)) if baseline else 0.0, 3)
    energy = round(machine_count * _KWH_PER_MACHINE_HOUR * 24.0 * uptime_fraction, 1)

    notes: list[str] = []
    notes.append(f"Bottleneck: {bottleneck.name} at {bottleneck.health_score:.0f}% health.")
    if body.downtime_hours > 0:
        notes.append(f"Modeled {body.downtime_hours:.1f}h downtime -> {uptime_fraction*100:.0f}% uptime.")
    if body.added_machines > 0:
        notes.append(f"Added {body.added_machines} machine(s): +{(capacity_scale-1)*100:.0f}% capacity.")
    if projected < baseline:
        notes.append("Projected throughput is below target; address the bottleneck first.")
    else:
        notes.append("Scenario meets or exceeds the target throughput.")

    result = SimulationResult(
        name=body.name,
        projected_throughput=projected,
        baseline_throughput=baseline,
        utilization=utilization,
        bottleneck_machine=bottleneck.name,
        energy_kwh=energy,
        notes=notes,
    )

    db.add(Simulation(name=body.name, params=body.model_dump(), result=result.model_dump()))
    db.commit()
    return result


@router.get("/history")
def simulation_history(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.query(Simulation).order_by(Simulation.created_at.desc()).limit(50).all()
    return [
        {"id": r.id, "name": r.name, "params": r.params, "result": r.result, "created_at": r.created_at}
        for r in rows
    ]
