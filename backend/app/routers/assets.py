"""Asset onboarding and digital-twin topology (FR2)."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_roles
from ..database import get_db
from ..models import (
    AuditLog,
    Factory,
    Machine,
    ProductionLine,
    Role,
    Sensor,
    User,
)
from ..schemas import (
    FactoryCreate,
    FactoryOut,
    LineOut,
    MachineCreate,
    MachineDetail,
    MachineOut,
    SensorOut,
)

router = APIRouter(prefix="/api", tags=["assets"])


@router.get("/factories", response_model=list[FactoryOut])
def list_factories(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Factory).all()


@router.post("/factories", response_model=FactoryOut)
def create_factory(
    body: FactoryCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.admin, Role.manager)),
):
    factory = Factory(name=body.name, location=body.location)
    db.add(factory)
    db.commit()
    db.refresh(factory)
    db.add(AuditLog(user_id=user.id, actor=user.email, action="create_factory", detail=body.name))
    db.commit()
    return factory


@router.get("/lines", response_model=list[LineOut])
def list_lines(
    factory_id: int | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(ProductionLine)
    if factory_id is not None:
        q = q.filter(ProductionLine.factory_id == factory_id)
    return q.all()


@router.get("/machines", response_model=list[MachineOut])
def list_machines(
    line_id: int | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(Machine)
    if line_id is not None:
        q = q.filter(Machine.line_id == line_id)
    return q.all()


@router.get("/machines/{machine_id}", response_model=MachineDetail)
def get_machine(machine_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    machine = db.get(Machine, machine_id)
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    return machine


@router.post("/machines", response_model=MachineOut)
def create_machine(
    body: MachineCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.admin, Role.manager)),
):
    line = db.get(ProductionLine, body.line_id)
    if not line:
        raise HTTPException(status_code=404, detail="Production line not found")
    machine = Machine(line_id=body.line_id, name=body.name, asset_type=body.asset_type)
    db.add(machine)
    db.commit()
    db.refresh(machine)
    db.add(AuditLog(user_id=user.id, actor=user.email, action="create_machine", detail=body.name))
    db.commit()
    return machine


@router.get("/machines/{machine_id}/sensors", response_model=list[SensorOut])
def machine_sensors(machine_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return db.query(Sensor).filter(Sensor.machine_id == machine_id).all()
