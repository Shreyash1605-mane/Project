"""Seed the database with demo users and a sample factory topology."""
from __future__ import annotations

import random

from sqlalchemy.orm import Session

from .auth import hash_password
from .models import Factory, Machine, MachineStatus, ProductionLine, Role, Sensor, User

DEMO_USERS = [
    ("admin@factory.ai", "System Admin", Role.admin),
    ("manager@factory.ai", "Factory Manager", Role.manager),
    ("operator@factory.ai", "Line Operator", Role.operator),
    ("maintenance@factory.ai", "Maintenance Engineer", Role.maintenance),
    ("planner@factory.ai", "Production Planner", Role.planner),
    ("exec@factory.ai", "Executive", Role.executive),
]
DEMO_PASSWORD = "Password123!"

_SENSOR_TEMPLATES = [
    # metric, unit, nominal, warn, crit
    ("temperature", "°C", 65.0, 85.0, 95.0),
    ("vibration", "mm/s", 2.5, 6.0, 9.0),
    ("pressure", "bar", 4.0, 6.5, 8.0),
    ("rpm", "rpm", 1500.0, 1750.0, 1900.0),
    ("power", "kW", 40.0, 60.0, 75.0),
]

_MACHINE_TYPES = ["CNC Mill", "Injection Molder", "Robotic Arm", "Conveyor", "Press", "Welder", "Packager"]


def seed(db: Session) -> None:
    if db.query(User).count() == 0:
        for email, name, role in DEMO_USERS:
            db.add(
                User(
                    email=email,
                    full_name=name,
                    role=role,
                    hashed_password=hash_password(DEMO_PASSWORD),
                )
            )
        db.commit()

    if db.query(Factory).count() > 0:
        return

    random.seed(7)
    factory = Factory(name="Pune Assembly Plant", location="Pune, India")
    db.add(factory)
    db.flush()

    for li in range(1, 4):
        line = ProductionLine(
            factory_id=factory.id,
            name=f"Line {li}",
            target_throughput=random.choice([90, 120, 150]),
        )
        db.add(line)
        db.flush()

        for mi in range(1, random.randint(3, 5)):
            mtype = random.choice(_MACHINE_TYPES)
            start_health = random.choice([98, 92, 88, 74, 61, 96])
            machine = Machine(
                line_id=line.id,
                name=f"{mtype} L{li}-{mi}",
                asset_type=mtype,
                status=MachineStatus.healthy,
                health_score=start_health,
                rul_days=180.0 * (start_health / 100.0),
            )
            db.add(machine)
            db.flush()

            for metric, unit, nominal, warn, crit in _SENSOR_TEMPLATES:
                db.add(
                    Sensor(
                        machine_id=machine.id,
                        name=f"{metric}-{machine.id}",
                        metric=metric,
                        unit=unit,
                        nominal=nominal,
                        warn_threshold=warn,
                        crit_threshold=crit,
                    )
                )
    db.commit()
