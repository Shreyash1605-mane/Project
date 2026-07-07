# AI Digital Twin for Factories

An AI-powered **Digital Twin** platform that creates a virtual representation of
factory assets, production lines, and workflows to **predict failures**,
**optimize production**, **simulate scenarios**, and **support decisions**.

This repository is a working, runnable **MVP prototype** of the SRS v1.0. It
demonstrates the full platform loop end-to-end — live IoT telemetry ingestion,
AI analytics (anomaly detection, RUL, forecasting), role-based dashboards,
alerting, what-if simulation, and an AI assistant — with **zero external setup**
(seeded data + SQLite + a built-in telemetry simulator).

---

## Architecture

```
                 ┌──────────────────────────────────────────────┐
   Browser  ───► │  React + TypeScript + Vite  (role dashboards) │
                 └───────────────┬──────────────────────────────┘
                       REST /api │  WebSocket /ws/telemetry
                 ┌───────────────▼──────────────────────────────┐
                 │  FastAPI backend                              │
                 │  • Auth + RBAC (OAuth2 / JWT)                 │
                 │  • Asset / telemetry / alerts / reports APIs  │
                 │  • Telemetry simulator (background task)      │
                 │  • AI engine (scikit-learn / numpy)           │
                 └───────────────┬──────────────────────────────┘
                                 │ SQLAlchemy
                 ┌───────────────▼──────────────────────────────┐
                 │  SQLite (demo)  ·  swappable for Postgres     │
                 └──────────────────────────────────────────────┘
```

- **Frontend**: React 18, TypeScript, Vite, Recharts, React Router.
- **Backend**: Python 3.12, FastAPI, SQLAlchemy 2, Uvicorn.
- **AI engine**: scikit-learn (IsolationForest anomaly detection, linear
  forecasting) + a hybrid physics/data RUL model.
- **Streaming**: WebSocket push from a telemetry simulator (stands in for the
  MQTT/Kafka ingestion path described in the SRS).
- **Deployment**: Docker + docker-compose (Kubernetes-ready containers).

> The SRS lists Firebase; this MVP uses SQLite/SQLAlchemy so it runs offline
> with no cloud credentials. The data layer is isolated behind SQLAlchemy, so
> swapping in Postgres/Firebase later is a config change, not a rewrite.

---

## Quick start (local dev)

Two terminals. **Backend** (Python 3.12+):

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend** (Node 20+):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server proxies `/api` and
`/ws` to the backend on port 8000.

### Or run everything with Docker

```bash
docker compose up --build
```

- Frontend: http://localhost:8080
- Backend API + docs: http://localhost:8000/docs

---

## Demo accounts

All accounts use the password **`Password123!`**. Each role sees a different set
of dashboards and actions (RBAC).

| Role         | Email                     | Highlights                                   |
|--------------|---------------------------|----------------------------------------------|
| Admin        | `admin@factory.ai`        | Everything, incl. audit logs                 |
| Manager      | `manager@factory.ai`      | Dashboards, approvals, audit                 |
| Operator     | `operator@factory.ai`     | Monitoring, alerts                           |
| Maintenance  | `maintenance@factory.ai`  | Predictive maintenance, work orders          |
| Planner      | `planner@factory.ai`      | What-if simulation, reports                  |
| Executive    | `exec@factory.ai`         | KPI reports, simulation                      |

---

## Feature ↔ SRS requirement mapping

| SRS  | Requirement                          | Where                                            |
|------|--------------------------------------|--------------------------------------------------|
| FR1  | Auth + RBAC                          | `backend/app/auth.py`, `routers/auth.py`         |
| FR2  | Asset onboarding / twin creation     | `routers/assets.py`, `seed.py`                   |
| FR3  | Live telemetry ingestion (REST/sim)  | `routers/telemetry.py`, `simulator.py`           |
| FR4  | Factory visualization                | Live Monitoring + asset dashboards (frontend)    |
| FR5  | Machine health monitoring            | `routers/predictions.py`, Live Monitoring        |
| FR6  | AI anomaly detection                 | `ai/anomaly.py`, asset detail page               |
| FR7  | Predictive maintenance / RUL         | `ai/rul.py`, `routers/maintenance.py`, Predictive|
| FR8  | Production bottleneck prediction     | `routers/simulation.py`                          |
| FR9  | Energy consumption analytics         | `routers/reports.py` (energy), Energy page       |
| FR10 | Scenario (what-if) simulation        | `routers/simulation.py`, Simulation page         |
| FR11 | Alerting                             | `routers/alerts.py`, Alerts page                 |
| FR12 | Reports & KPI dashboards             | `routers/reports.py`, Reports page               |
| FR13 | Audit logs                           | `routers/audit.py`, Audit page                   |
| FR14 | API integration (ERP/MES/SCADA)      | REST APIs + `/api/telemetry/ingest`              |
| FR15 | AI assistant for querying data       | `routers/assistant.py`, Assistant page           |

---

## AI modules

- **Anomaly detection** (`ai/anomaly.py`) — IsolationForest over sensor windows
  with a robust MAD fallback for short series; returns **explainable** reasons.
- **Remaining Useful Life** (`ai/rul.py`) — hybrid physics + data wear model
  mapping multi-sensor stress → health → RUL → failure probability →
  recommended action.
- **Forecasting** (`ai/forecast.py`) — trend + mean-reversion projection of
  telemetry / production series.
- **Recommendation & explainability** — surfaced in the asset detail and
  predictive-maintenance views.

---

## API overview

Interactive OpenAPI docs at `http://localhost:8000/docs`. Key endpoints:

```
POST /api/auth/login              # JWT login
GET  /api/machines                # asset registry
GET  /api/predictions             # health / RUL / failure risk (ranked)
GET  /api/telemetry/sensor/{id}/anomalies
GET  /api/telemetry/sensor/{id}/forecast
POST /api/simulation/run          # what-if scenario
GET  /api/reports/kpis            # OEE, health, throughput, energy
POST /api/assistant/ask           # natural-language query
WS   /ws/telemetry                # live telemetry stream
```

---

## Project layout

```
digital-twin-factory/
├── backend/
│   └── app/
│       ├── main.py            # FastAPI app, WebSocket, lifespan
│       ├── models.py          # SQLAlchemy entities (SRS §8)
│       ├── auth.py            # JWT + RBAC
│       ├── simulator.py       # IoT telemetry simulator
│       ├── ai/                # anomaly, rul, forecast
│       └── routers/           # REST endpoints
└── frontend/
    └── src/
        ├── api/               # typed API client
        ├── hooks/             # useTelemetry (WebSocket)
        ├── components/        # Layout, UI primitives
        └── pages/             # dashboards
```

---

## Roadmap toward the full SRS

Not yet implemented (deliberately out of MVP scope): 3D/AR-VR visualization,
managed MQTT/Kafka ingestion at 10k-sensor scale, Postgres/Firebase persistence,
Kubernetes manifests, real Email/SMS gateways, hosted-LLM assistant, federated
learning, and the graph-based digital-twin research contributions. The current
architecture is structured so these slot in without a rewrite.
