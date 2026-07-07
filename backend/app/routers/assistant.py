"""AI assistant for querying factory data (FR15).

A lightweight intent-matching assistant over the live digital-twin state. It is
intentionally dependency-free (no external LLM key required) so the demo runs
offline; the interface is structured so a hosted LLM can be swapped in later.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..ai.rul import recommend_action
from ..auth import get_current_user
from ..database import get_db
from ..models import Alert, Machine, MachineStatus, User
from ..schemas import AssistantAnswer, AssistantQuery

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.post("/ask", response_model=AssistantAnswer)
def ask(body: AssistantQuery, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    q = body.question.lower()

    if any(w in q for w in ["risk", "fail", "worst", "critical", "attention"]):
        worst = db.query(Machine).order_by(Machine.health_score.asc()).limit(3).all()
        lines = [
            f"{m.name}: {m.health_score:.0f}% health, RUL {m.rul_days:.0f}d "
            f"— {recommend_action(m.health_score, m.rul_days)}"
            for m in worst
        ]
        return AssistantAnswer(
            answer="Assets needing attention:\n" + "\n".join(lines),
            data={"machines": [{"name": m.name, "health": m.health_score, "rul_days": m.rul_days} for m in worst]},
        )

    if any(w in q for w in ["alert", "alarm", "warning"]):
        count = db.query(func.count(Alert.id)).filter(Alert.acknowledged.is_(False)).scalar() or 0
        recent = db.query(Alert).order_by(Alert.created_at.desc()).limit(5).all()
        lines = [f"[{a.severity.value}] {a.title}" for a in recent]
        return AssistantAnswer(
            answer=f"There are {count} unacknowledged alerts. Most recent:\n" + "\n".join(lines),
            data={"active_alerts": int(count)},
        )

    if any(w in q for w in ["health", "status", "overview", "summary", "how many"]):
        machines = db.query(Machine).all()
        healthy = sum(1 for m in machines if m.status == MachineStatus.healthy)
        avg = round(sum(m.health_score for m in machines) / len(machines), 1) if machines else 0
        return AssistantAnswer(
            answer=f"Fleet: {len(machines)} machines, {healthy} healthy, average health {avg}%.",
            data={"total": len(machines), "healthy": healthy, "avg_health": avg},
        )

    if any(w in q for w in ["energy", "power", "consumption"]):
        return AssistantAnswer(
            answer="Energy analytics are available on the Energy dashboard; power draw is tracked per line over 24h.",
            data={"hint": "GET /api/reports/energy"},
        )

    return AssistantAnswer(
        answer=(
            "I can answer questions about machine health, risk/failures, active alerts, and energy. "
            "Try: 'Which machines are at risk?' or 'How many active alerts?'"
        ),
        data={},
    )
