"""FastAPI application entrypoint for the AI Digital Twin platform."""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import Base, SessionLocal, engine
from .routers import (
    alerts,
    assets,
    assistant,
    audit,
    auth,
    maintenance,
    predictions,
    reports,
    simulation,
    telemetry,
)
from .seed import seed
from .simulator import run_simulator
from .ws import manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed(db)
    finally:
        db.close()
    task = asyncio.create_task(run_simulator())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title=settings.app_name, version=settings.version, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (auth, assets, telemetry, predictions, maintenance, alerts, simulation, reports, audit, assistant):
    app.include_router(r.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "app": settings.app_name, "version": settings.version}


@app.websocket("/ws/telemetry")
async def ws_telemetry(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Keep the socket open; server pushes data via the simulator.
            await websocket.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(websocket)
    except Exception:  # noqa: BLE001
        await manager.disconnect(websocket)
