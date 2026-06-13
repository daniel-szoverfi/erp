"""
schemas.py — Pydantic request and response models.
"""

from typing import Literal, Optional
from pydantic import BaseModel, EmailStr


# ── Auth ──────────────────────────────────────────────────────────────────────

class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class CompanyOut(BaseModel):
    id: int
    name: str
    email: str
    created_at: str


# ── Datasets ──────────────────────────────────────────────────────────────────

class DatasetOut(BaseModel):
    id: int
    name: str
    filename: str
    row_count: int
    columns: list[str]
    uploaded_at: str

class DatasetPreview(BaseModel):
    dataset: DatasetOut
    rows: list[dict]


# ── Forecasting ───────────────────────────────────────────────────────────────

MODEL_NAMES = Literal["prophet", "hw", "sarimax", "prophetxgb", "tbats", "ensemble"]

class ForecastRequest(BaseModel):
    dataset_id: int
    model_name: MODEL_NAMES
    forecast_start: str        # ISO date, e.g. "2029-01-01" — train on everything before this
    forecast_days: int = 90    # how many days to forecast forward
    use_holidays: bool = True
    use_weather: bool = True
    use_marketing: bool = True
    use_online_trends: bool = True

class ForecastRunOut(BaseModel):
    id: int
    dataset_id: int
    model_name: str
    use_holidays: bool
    use_weather: bool
    use_marketing: bool
    use_online_trends: bool
    forecast_start: str
    forecast_days: int
    mae: Optional[float]       # null when no actuals exist (pure future forecast)
    rmse: Optional[float]
    mape: Optional[float]
    status: str
    error_message: Optional[str]
    started_at: str
    completed_at: Optional[str]

class PredictionPoint(BaseModel):
    date: str
    predicted: float
    actual: Optional[float]    # null for future dates not yet in the dataset

class ForecastDetail(BaseModel):
    run: ForecastRunOut
    predictions: list[PredictionPoint]


# ── Dashboard ─────────────────────────────────────────────────────────────────

class DashboardSummary(BaseModel):
    company_name: str
    dataset_count: int
    forecast_count: int
    best_model: Optional[str]
    best_mape: Optional[float]
    recent_forecasts: list[ForecastRunOut]
