"""Machine health (FR5) and predictive maintenance (FR7)."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..ai.rul import failure_probability, recommend_action
from ..auth import get_current_user
from ..database import get_db
from ..models import Machine, User
from ..schemas import PredictionOut

router = APIRouter(prefix="/api/predictions", tags=["predictions"])


@router.get("", response_model=list[PredictionOut])
def all_predictions(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    machines = db.query(Machine).all()
    out: list[PredictionOut] = []
    for m in machines:
        out.append(
            PredictionOut(
                machine_id=m.id,
                machine_name=m.name,
                health_score=m.health_score,
                rul_days=m.rul_days,
                failure_probability=failure_probability(m.health_score),
                recommended_action=recommend_action(m.health_score, m.rul_days),
            )
        )
    out.sort(key=lambda p: p.failure_probability, reverse=True)
    return out


@router.get("/{machine_id}", response_model=PredictionOut)
def machine_prediction(machine_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    m = db.get(Machine, machine_id)
    if not m:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Machine not found")
    return PredictionOut(
        machine_id=m.id,
        machine_name=m.name,
        health_score=m.health_score,
        rul_days=m.rul_days,
        failure_probability=failure_probability(m.health_score),
        recommended_action=recommend_action(m.health_score, m.rul_days),
    )
