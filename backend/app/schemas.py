"""Pydantic schemas for API I/O."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr

from .models import AlertSeverity, MachineStatus, Role


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: Role


class UserCreate(UserBase):
    password: str


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class FactoryCreate(BaseModel):
    name: str
    location: str


class FactoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    location: str


class LineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    factory_id: int
    name: str
    target_throughput: float


class SensorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    machine_id: int
    name: str
    metric: str
    unit: str
    nominal: float
    warn_threshold: float
    crit_threshold: float


class MachineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    line_id: int
    name: str
    asset_type: str
    status: MachineStatus
    health_score: float
    rul_days: float


class MachineDetail(MachineOut):
    sensors: list[SensorOut] = []


class MachineCreate(BaseModel):
    line_id: int
    name: str
    asset_type: str = "generic"


class TelemetryPoint(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    sensor_id: int
    machine_id: int
    ts: datetime
    value: float


class TelemetryIngest(BaseModel):
    sensor_id: int
    value: float


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    machine_id: int
    severity: AlertSeverity
    title: str
    message: str
    acknowledged: bool
    created_at: datetime


class MaintenanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    machine_id: int
    kind: str
    description: str
    status: str
    scheduled_for: datetime
    created_at: datetime


class MaintenanceCreate(BaseModel):
    machine_id: int
    kind: str = "preventive"
    description: str = ""
    scheduled_for: datetime | None = None


class PredictionOut(BaseModel):
    machine_id: int
    machine_name: str
    health_score: float
    rul_days: float
    failure_probability: float
    recommended_action: str


class SimulationRequest(BaseModel):
    name: str = "scenario"
    line_id: int
    throughput_multiplier: float = 1.0
    downtime_hours: float = 0.0
    added_machines: int = 0


class SimulationResult(BaseModel):
    name: str
    projected_throughput: float
    baseline_throughput: float
    utilization: float
    bottleneck_machine: str | None
    energy_kwh: float
    notes: list[str]


class KpiSummary(BaseModel):
    total_machines: int
    healthy: int
    degraded: int
    critical: int
    offline: int
    active_alerts: int
    avg_health: float
    oee: float
    energy_kwh_today: float
    throughput_units_hour: float


class AssistantQuery(BaseModel):
    question: str


class AssistantAnswer(BaseModel):
    answer: str
    data: dict
