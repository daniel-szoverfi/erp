# ERP Backend — Implementation Plan

## Status: Complete (Session 6)

## Stack
- FastAPI + aiosqlite (SQLite) + JWT (python-jose) + bcrypt (passlib)
- Swagger UI at http://localhost:8000/docs

## File Overview
| File | Purpose |
|---|---|
| `main.py` | App entry, CORS, router wiring, dashboard endpoint |
| `database.py` | SQLite setup, 3 tables, `get_db` dependency |
| `schemas.py` | Pydantic request/response models |
| `auth.py` | `/auth/signup`, `/auth/login`, `/auth/me`, JWT utils |
| `datasets.py` | `/datasets` — upload CSV, list, preview, delete |
| `forecasting.py` | `/forecast/run`, `/forecast/results`, `/forecast/results/{id}` |
| `predictor.py` | Model bridge — Prophet/HW/SARIMAX/ProphetXGB/TBATS/Ensemble with factor toggles |
| `requirements.txt` | Python dependencies |

## Database Tables
- `companies` — id, name, email, password_hash, created_at
- `datasets` — id, company_id, name, filename, row_count, columns (JSON), uploaded_at
- `forecast_runs` — id, company_id, dataset_id, model_name, 4 toggle flags, test_days, mae/rmse/mape, predictions_json, status, error_message, started_at, completed_at

## API Endpoints (13 total)
### Auth
- POST /auth/signup → TokenResponse
- POST /auth/login  → TokenResponse
- GET  /auth/me     → CompanyOut

### Datasets
- GET    /datasets           → list[DatasetOut]
- POST   /datasets/upload    → DatasetOut
- GET    /datasets/{id}      → DatasetPreview (50 rows)
- DELETE /datasets/{id}      → 204

### Forecasting
- POST /forecast/run           → ForecastRunOut
- GET  /forecast/results       → list[ForecastRunOut]
- GET  /forecast/results/{id}  → ForecastDetail (with predictions array)

### Dashboard
- GET /dashboard/summary → DashboardSummary

### Health
- GET / → {"status": "ok"}

## Running the Server
```bash
cd "G:/My Drive/OneShot/Code/ERP/backend"
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Tasks
- [x] Create folder structure and requirements.txt
- [x] database.py — SQLite setup, 3 tables, get_db dependency
- [x] schemas.py — all Pydantic models
- [x] auth.py — signup, login, JWT, get_current_company
- [x] datasets.py — upload CSV, list, preview, delete
- [x] predictor.py — model wrapper with factor toggles
- [x] forecasting.py — run forecast, list results, get result detail
- [x] main.py — FastAPI app, CORS, lifespan, dashboard endpoint
- [ ] Install dependencies and smoke-test via Swagger UI
- [ ] Connect to Next.js frontend (Session 6 — frontend phase)
