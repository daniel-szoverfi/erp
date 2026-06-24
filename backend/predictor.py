"""
predictor.py — Bridge between FastAPI endpoints and the Models/ forecasting code.

Forecast modes:
  Backtesting  — forecast_start is within the dataset → actuals available → metrics computed
  Future       — forecast_start is past the dataset end → predictions only, actual=None

Factor toggles (use_holidays, use_weather, use_marketing, use_online_trends) only affect
models with exogenous variable support: Prophet, SARIMAX, ProphetXGB.
HW and TBATS are univariate and ignore toggles.

For future-date forecasting, exogenous features are forward-filled from the last training row.
"""

import sys
import os
import warnings

warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd

# Allow importing from Models/
_PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
sys.path.insert(0, _PROJECT_ROOT)

from Models.common import compute_metrics  # noqa: E402

AVAILABLE_MODELS = {
    "prophet":    "Prophet",
    "hw":         "Holt-Winters",
    "sarimax":    "SARIMAX",
    "prophetxgb": "Prophet+XGBoost",
    "tbats":      "TBATS",
    "ensemble":   "Ensemble",
}

_WEATHER_COLS   = ["Weather_Temperature", "Humidity_Level", "Rainfall_mm"]
_MARKETING_COLS = ["Marketing_Expenditure"]
_ONLINE_COLS    = ["Online_Search_Trend_Index"]
_HOLIDAY_COLS   = ["Holiday_or_Event", "Promotion_Type"]


def _load_csv(csv_path: str) -> pd.DataFrame:
    df = pd.read_csv(csv_path, parse_dates=["Date"], index_col="Date")
    df = df.rename(columns={"Sales_Volume": "y"})
    df = df.asfreq("D")
    df["y"] = df["y"].fillna(0)
    for col in df.columns:
        if col != "y" and df[col].dtype in [np.float64, np.int64, float, int]:
            df[col] = df[col].fillna(df[col].median())
    return df


def _build_exog_cols(
    df: pd.DataFrame,
    use_holidays: bool,
    use_weather: bool,
    use_marketing: bool,
    use_online_trends: bool,
    include_promotion: bool = True,
) -> list[str]:
    wanted = []
    if use_weather:
        wanted += _WEATHER_COLS
    if use_marketing:
        wanted += _MARKETING_COLS
    if use_online_trends:
        wanted += _ONLINE_COLS
    if use_holidays:
        cols = _HOLIDAY_COLS if include_promotion else ["Holiday_or_Event"]
        wanted += cols
    return [c for c in wanted if c in df.columns and df[c].notna().any()]


def _build_test_df(
    df: pd.DataFrame,
    forecast_start_dt: pd.Timestamp,
    forecast_days: int,
) -> pd.DataFrame:
    """
    Build the test DataFrame for the forecast window.

    - Dates within the dataset: use real rows (including actual y).
    - Dates beyond the dataset end: y=NaN, exog columns forward-filled from
      the last training row so models that need exog values can still run.
    """
    forecast_index = pd.date_range(start=forecast_start_dt, periods=forecast_days, freq="D")

    # Rows already in the dataset for the forecast window
    test = df.reindex(forecast_index)

    # Forward-fill exog for future dates using the last known training row
    last_train = df[df.index < forecast_start_dt].iloc[-1]
    for col in test.columns:
        if col != "y":
            test[col] = test[col].fillna(last_train.get(col, 0))

    return test


def _predictions_as_records(
    test: pd.DataFrame,
    preds: pd.Series,
    lower: pd.Series | None = None,
    upper: pd.Series | None = None,
) -> list[dict]:
    """
    Build the predictions record list.
    actual is None for future dates that have no data in the dataset.
    lower/upper are confidence interval bounds (Prophet only).
    """
    records = []
    for date, predicted in zip(preds.index, preds.values):
        raw_actual = test.loc[date, "y"] if date in test.index else None
        if raw_actual is None or (isinstance(raw_actual, float) and np.isnan(raw_actual)):
            actual = None
        else:
            actual = round(float(raw_actual), 4)
        records.append({
            "date":      date.strftime("%Y-%m-%d"),
            "actual":    actual,
            "predicted": round(float(predicted), 4),
            "lower":     round(float(lower[date]), 4) if lower is not None and date in lower.index else None,
            "upper":     round(float(upper[date]), 4) if upper is not None and date in upper.index else None,
        })
    return records


def _compute_metrics_safe(test: pd.DataFrame, preds: pd.Series) -> dict:
    """Compute metrics only for dates that have actuals. Returns None values if none exist."""
    mask = test["y"].notna()
    if not mask.any():
        return {"MAE": None, "RMSE": None, "MAPE": None}
    return compute_metrics(test.loc[mask, "y"], preds[mask])


# ── Model implementations ─────────────────────────────────────────────────────

def _run_prophet(
    train: pd.DataFrame,
    test: pd.DataFrame,
    regressors: list[str],
    holidays_df,
) -> tuple[pd.Series, pd.Series, pd.Series]:
    """Returns (preds, lower_80, upper_80)."""
    from prophet import Prophet

    prophet_train = train[["y"] + regressors].copy()
    prophet_train = prophet_train.reset_index().rename(columns={"Date": "ds"})

    m = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=True,
        daily_seasonality=False,
        holidays=holidays_df,
        seasonality_mode="multiplicative",
        seasonality_prior_scale=10,
        holidays_prior_scale=10,
        changepoint_prior_scale=0.05,
        interval_width=0.80,
    )
    for col in regressors:
        m.add_regressor(col)
    m.fit(prophet_train)

    df_full = pd.concat([train, test])
    future = m.make_future_dataframe(periods=len(test), freq="D")
    if regressors:
        full_reg = df_full[regressors].reset_index().rename(columns={"Date": "ds"})
        future = future.merge(full_reg, on="ds", how="left")

    forecast = m.predict(future)
    tail = forecast.iloc[-len(test):]
    idx = test.index
    return (
        pd.Series(tail["yhat"].values, index=idx, name="Prophet"),
        pd.Series(tail["yhat_lower"].values, index=idx, name="lower"),
        pd.Series(tail["yhat_upper"].values, index=idx, name="upper"),
    )


def _run_hw(train: pd.DataFrame, test: pd.DataFrame) -> pd.Series:
    from statsmodels.tsa.holtwinters import ExponentialSmoothing

    has_zeros = (train["y"] <= 0).any()
    t = "add" if has_zeros else "mul"
    s = "add" if has_zeros else "mul"

    model = ExponentialSmoothing(
        endog=train["y"], trend=t, seasonal=s, seasonal_periods=7
    ).fit(optimized=True)

    preds = model.forecast(steps=len(test))
    return pd.Series(preds.values, index=test.index, name="HW")


def _run_sarimax(
    train: pd.DataFrame,
    test: pd.DataFrame,
    exog_cols: list[str],
) -> pd.Series:
    from pmdarima import auto_arima

    train_exog = train[exog_cols] if exog_cols else None
    test_exog  = test[exog_cols]  if exog_cols else None

    model = auto_arima(
        y=train["y"],
        X=train_exog,
        m=7,
        seasonal=True,
        stepwise=True,
        max_p=2, max_q=2,
        max_P=1, max_Q=1,
        suppress_warnings=True,
        error_action="ignore",
    )
    vals = model.predict(n_periods=len(test), X=test_exog)
    return pd.Series(vals, index=test.index, name="SARIMAX")


def _run_prophetxgb(
    train: pd.DataFrame,
    test: pd.DataFrame,
    prophet_regressors: list[str],
    xgb_features: list[str],
    holidays_df,
) -> pd.Series:
    import xgboost as xgb
    from prophet import Prophet

    prophet_train = train[["y"] + prophet_regressors].copy()
    prophet_train = prophet_train.reset_index().rename(columns={"Date": "ds"})

    m = Prophet(
        yearly_seasonality=True,
        weekly_seasonality=True,
        daily_seasonality=False,
        holidays=holidays_df,
        seasonality_mode="multiplicative",
        seasonality_prior_scale=10,
        holidays_prior_scale=10,
        changepoint_prior_scale=0.05,
    )
    for col in prophet_regressors:
        m.add_regressor(col)
    m.fit(prophet_train)

    df_full = pd.concat([train, test])
    future = m.make_future_dataframe(periods=len(test), freq="D")
    if prophet_regressors:
        full_reg = df_full[prophet_regressors].reset_index().rename(columns={"Date": "ds"})
        future = future.merge(full_reg, on="ds", how="left")

    forecast = m.predict(future)
    component_cols = ["trend", "weekly", "yearly"]
    if holidays_df is not None and "holidays" in forecast.columns:
        component_cols.append("holidays")

    prophet_components = forecast.set_index("ds")[component_cols].copy()
    prophet_components.index = df_full.index

    # Propagate Prophet's 80% interval to the XGBoost output as an approximation
    tail = forecast.iloc[-len(test):]
    lower_series = pd.Series(tail["yhat_lower"].values, index=test.index, name="lower")
    upper_series = pd.Series(tail["yhat_upper"].values, index=test.index, name="upper")

    available_xgb = [c for c in xgb_features if c in df_full.columns]
    df_xgb = pd.concat([df_full[["y"] + available_xgb], prophet_components], axis=1)
    n_test = len(test)
    xgb_train = df_xgb.iloc[:-n_test]
    xgb_test  = df_xgb.iloc[-n_test:]

    Train_dmat = xgb.DMatrix(data=xgb_train.drop(columns="y"), label=xgb_train["y"])
    Test_dmat  = xgb.DMatrix(data=xgb_test.drop(columns="y"),  label=xgb_test["y"])

    params = {
        "learning_rate": 0.1, "max_depth": 3, "subsample": 0.8,
        "colsample_bytree": 0.8, "min_child_weight": 1, "gamma": 1,
        "eval_metric": "rmse", "objective": "reg:squarederror", "seed": 42,
    }
    xgb_model = xgb.train(
        params=params, dtrain=Train_dmat, num_boost_round=200,
        evals=[(Test_dmat, "test")], verbose_eval=False,
    )
    preds = pd.Series(xgb_model.predict(Test_dmat), index=test.index, name="ProphetXGB")
    return preds, lower_series, upper_series


def _run_tbats(train: pd.DataFrame, test: pd.DataFrame) -> pd.Series:
    from tbats import TBATS as TBATSEstimator

    estimator = TBATSEstimator(seasonal_periods=[7, 365.25])
    fitted = estimator.fit(train["y"])
    return pd.Series(
        fitted.forecast(steps=len(test)),
        index=test.index,
        name="TBATS",
    )


# ── Public API ────────────────────────────────────────────────────────────────

def run_forecast(
    csv_path: str,
    model_name: str,
    forecast_start: str,
    forecast_days: int = 90,
    use_holidays: bool = True,
    use_weather: bool = True,
    use_marketing: bool = True,
    use_online_trends: bool = True,
) -> dict:
    """
    Returns {
        "mae":   float | None,
        "rmse":  float | None,
        "mape":  float | None,
        "predictions": [{"date": str, "predicted": float, "actual": float | None}, ...]
    }

    mae/rmse/mape are None when the entire forecast window is in the future
    (no actuals available to compare against).

    Raises on failure — caller should handle.
    """
    df = _load_csv(csv_path)
    forecast_start_dt = pd.Timestamp(forecast_start)

    train = df[df.index < forecast_start_dt]
    if len(train) == 0:
        raise ValueError(
            f"No training data found before {forecast_start}. "
            f"Dataset starts at {df.index[0].date()}."
        )

    test = _build_test_df(df, forecast_start_dt, forecast_days)

    # Build holidays dataframe for Prophet / ProphetXGB
    if use_holidays and "Holiday_or_Event" in df.columns:
        hol_dates = df[df["Holiday_or_Event"] == 1].index
        holidays_df = pd.DataFrame({
            "holiday":      "holiday",
            "ds":           hol_dates,
            "lower_window": 0,
            "upper_window": 0,
        })
    else:
        holidays_df = None

    lower: pd.Series | None = None
    upper: pd.Series | None = None

    if model_name == "prophet":
        regressors = _build_exog_cols(
            df, use_holidays=False,
            use_weather=use_weather,
            use_marketing=use_marketing,
            use_online_trends=use_online_trends,
        )
        preds, lower, upper = _run_prophet(train, test, regressors, holidays_df)

    elif model_name == "hw":
        preds = _run_hw(train, test)

    elif model_name == "sarimax":
        exog_cols = _build_exog_cols(
            df,
            use_holidays=use_holidays,
            use_weather=use_weather,
            use_marketing=use_marketing,
            use_online_trends=use_online_trends,
            include_promotion=True,
        )
        preds = _run_sarimax(train, test, exog_cols)

    elif model_name == "prophetxgb":
        prophet_regressors = _build_exog_cols(
            df, use_holidays=False,
            use_weather=use_weather,
            use_marketing=use_marketing,
            use_online_trends=use_online_trends,
        )
        xgb_features = _build_exog_cols(
            df,
            use_holidays=use_holidays,
            use_weather=use_weather,
            use_marketing=use_marketing,
            use_online_trends=use_online_trends,
            include_promotion=True,
        )
        preds, lower, upper = _run_prophetxgb(train, test, prophet_regressors, xgb_features, holidays_df)

    elif model_name == "tbats":
        preds = _run_tbats(train, test)

    elif model_name == "ensemble":
        results = []
        for sub_model in ["prophet", "hw", "sarimax", "tbats"]:
            try:
                sub = run_forecast(
                    csv_path, sub_model,
                    forecast_start=forecast_start,
                    forecast_days=forecast_days,
                    use_holidays=use_holidays,
                    use_weather=use_weather,
                    use_marketing=use_marketing,
                    use_online_trends=use_online_trends,
                )
                results.append(pd.Series(
                    [p["predicted"] for p in sub["predictions"]],
                    index=test.index,
                ))
            except Exception:
                pass
        if not results:
            raise RuntimeError("All ensemble sub-models failed")
        preds = pd.Series(
            np.mean([r.values for r in results], axis=0),
            index=test.index,
            name="Ensemble",
        )

    else:
        raise ValueError(f"Unknown model: {model_name}")

    metrics  = _compute_metrics_safe(test, preds)
    predictions = _predictions_as_records(test, preds, lower, upper)

    return {
        "mae":         metrics["MAE"],
        "rmse":        metrics["RMSE"],
        "mape":        metrics["MAPE"],
        "predictions": predictions,
    }
