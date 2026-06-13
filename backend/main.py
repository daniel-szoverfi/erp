"""
main.py — FastAPI application entry point.

Swagger UI: http://localhost:8000/docs
"""

from dotenv import load_dotenv
load_dotenv()

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

import auth
import datasets
import forecasting
from auth import get_current_company
from database import get_db, init_db
from schemas import DashboardSummary, ForecastRunOut


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="ERP",
    description="Forecasting ERP for perishable goods — dissertation project.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,        prefix="/auth",     tags=["Auth"])
app.include_router(datasets.router,    prefix="/datasets", tags=["Datasets"])
app.include_router(forecasting.router, prefix="/forecast", tags=["Forecasting"])


@app.get("/", tags=["Health"])
async def root():
    return {"status": "ok", "message": "ERP API — visit /docs for Swagger UI"}


@app.get("/dashboard/summary", response_model=DashboardSummary, tags=["Dashboard"])
async def dashboard_summary(
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    cid = company["id"]

    async with db.execute(
        "SELECT COUNT(*) as n FROM datasets WHERE company_id = ?", (cid,)
    ) as cur:
        dataset_count = (await cur.fetchone())["n"]

    async with db.execute(
        "SELECT COUNT(*) as n FROM forecast_runs WHERE company_id = ?", (cid,)
    ) as cur:
        forecast_count = (await cur.fetchone())["n"]

    async with db.execute(
        """SELECT model_name, mape FROM forecast_runs
           WHERE company_id = ? AND status = 'done' AND mape IS NOT NULL
           ORDER BY mape ASC LIMIT 1""",
        (cid,),
    ) as cur:
        best_row = await cur.fetchone()

    best_model = best_row["model_name"] if best_row else None
    best_mape  = best_row["mape"]       if best_row else None

    async with db.execute(
        """SELECT * FROM forecast_runs WHERE company_id = ?
           ORDER BY started_at DESC LIMIT 5""",
        (cid,),
    ) as cur:
        recent_rows = await cur.fetchall()

    recent = [
        ForecastRunOut(
            id=r["id"], dataset_id=r["dataset_id"], model_name=r["model_name"],
            use_holidays=bool(r["use_holidays"]), use_weather=bool(r["use_weather"]),
            use_marketing=bool(r["use_marketing"]), use_online_trends=bool(r["use_online_trends"]),
            forecast_start=r["forecast_start"], forecast_days=r["forecast_days"],
            mae=r["mae"], rmse=r["rmse"], mape=r["mape"],
            status=r["status"], error_message=r["error_message"],
            started_at=r["started_at"], completed_at=r["completed_at"],
        )
        for r in recent_rows
    ]

    return DashboardSummary(
        company_name=company["name"],
        dataset_count=dataset_count,
        forecast_count=forecast_count,
        best_model=best_model,
        best_mape=best_mape,
        recent_forecasts=recent,
    )
