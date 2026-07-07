"""Maintenance records and approvals (FR7, use case: approve maintenance)."""
from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..database import get_db
from ..models import AuditLog, MaintenanceRecord, Role, User
from ..schemas import MaintenanceCreate, MaintenanceOut

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])


@router.get("", response_model=list[MaintenanceOut])
def list_records(
    machine_id: int | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(MaintenanceRecord)
    if machine_id is not None:
        q = q.filter(MaintenanceRecord.machine_id == machine_id)
    return q.order_by(MaintenanceRecord.scheduled_for).all()


@router.post("", response_model=MaintenanceOut)
def create_record(
    body: MaintenanceCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.maintenance, Role.manager, Role.planner)),
):
    record = MaintenanceRecord(
        machine_id=body.machine_id,
        kind=body.kind,
        description=body.description,
        scheduled_for=body.scheduled_for or datetime.now(UTC),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    db.add(AuditLog(user_id=user.id, actor=user.email, action="create_maintenance", detail=str(record.id)))
    db.commit()
    return record


@router.post("/{record_id}/approve", response_model=MaintenanceOut)
def approve_record(
    record_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.manager, Role.maintenance)),
):
    record = db.get(MaintenanceRecord, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    record.status = "approved"
    db.add(AuditLog(user_id=user.id, actor=user.email, action="approve_maintenance", detail=str(record_id)))
    db.commit()
    db.refresh(record)
    return record


@router.post("/{record_id}/complete", response_model=MaintenanceOut)
def complete_record(
    record_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.maintenance)),
):
    record = db.get(MaintenanceRecord, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    record.status = "completed"
    db.add(AuditLog(user_id=user.id, actor=user.email, action="complete_maintenance", detail=str(record_id)))
    db.commit()
    db.refresh(record)
    return record
