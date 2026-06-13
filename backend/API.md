# ERP Backend API Reference

Base URL: `http://localhost:8000`  
Swagger UI: `http://localhost:8000/docs`

Authentication: Bearer JWT. Set `DEV_MODE=true` in `.env` to bypass auth entirely (token becomes optional; unauthenticated requests are attributed to "Dev Company" id=9999).

---

## Auth

### POST /auth/signup
Register a new company. Returns a JWT.
```json
{ "name": "Acme", "email": "acme@example.com", "password": "secret123" }
```
Response: `{ "access_token": "...", "token_type": "bearer" }`

### POST /auth/login
Login with email + password.
```json
{ "email": "acme@example.com", "password": "secret123" }
```
Response: `{ "access_token": "...", "token_type": "bearer" }`

### GET /auth/me
Returns current company info.
```json
{ "id": 1, "name": "Acme", "email": "acme@example.com", "created_at": "..." }
```

---

## Datasets

### GET /datasets
List all datasets for the current company.
```json
[{ "id": 1, "name": "Flower Market", "filename": "...", "row_count": 3426, "columns": [...], "uploaded_at": "..." }]
```

### POST /datasets/upload
Upload a CSV file. Multipart form-data: `file` (required), `name` (optional display name).

CSV requirements:
- Must contain columns `Date` and `Sales_Volume`
- At least 100 rows

Supported optional columns: `Weather_Temperature`, `Humidity_Level`, `Rainfall_mm`, `Marketing_Expenditure`, `Holiday_or_Event`, `Promotion_Type`, `Online_Search_Trend_Index`, `Competitor_Price_Index`

Returns: `DatasetOut`

### POST /datasets/{id}/append
Extend an existing dataset with new rows. Same multipart format as upload (only `file`, no `name`).

Behaviour:
- Validates columns match the original dataset
- Merges new rows, deduplicating by `Date` (existing rows take priority)
- Updates `row_count` in the DB
- **Auto back-fills `actual` values** in `forecast_predictions` for all forecast runs on this dataset whose predicted dates are now covered by the new data
- **Recomputes mae/rmse/mape** for those runs

Use this to extend a dataset to the current date after you've run forecasts into the future.

Returns: updated `DatasetOut`

### GET /datasets/{id}
Preview the first 50 rows of a dataset.
```json
{ "dataset": { ...DatasetOut }, "rows": [{ "Date": "...", "Sales_Volume": 200, ... }] }
```

### DELETE /datasets/{id}
Delete dataset record and CSV file from disk.

---

## Forecasting

### POST /forecast/run
Run a model on a dataset. Synchronous — waits for the model to finish.

```json
{
  "dataset_id": 1,
  "model_name": "hw",
  "forecast_start": "2029-02-18",
  "forecast_days": 90,
  "use_holidays": true,
  "use_weather": true,
  "use_marketing": false,
  "use_online_trends": false
}
```

- `forecast_start` — ISO date (`YYYY-MM-DD`). The model trains on all data **before** this date.
- `forecast_days` — number of days to forecast forward from `forecast_start`.
- `model_name` — one of: `prophet`, `hw`, `sarimax`, `prophetxgb`, `tbats`, `ensemble`
- Factor toggles (`use_*`) — only affect `prophet`, `sarimax`, `prophetxgb`; ignored by `hw` and `tbats`

**Forecast modes:**
- Backtesting: `forecast_start` within dataset → actuals available → mae/rmse/mape computed
- Future: `forecast_start` past dataset end → predictions only → metrics are `null`

Approximate runtimes: `hw` ~5s, `prophet` ~20s, `sarimax` ~30s, `prophetxgb` ~45s, `tbats` ~2-3min, `ensemble` ~2min

Returns: `ForecastRunOut`

### GET /forecast/results
List all forecast runs for the current company.

Optional query params:
- `?dataset_id=1` — filter by dataset
- `?model_name=hw` — filter by model

Returns: `list[ForecastRunOut]`

### GET /forecast/results/{run_id}
Get full detail for a single run, including the per-day predictions.

```json
{
  "run": { ...ForecastRunOut },
  "predictions": [
    { "date": "2029-02-18", "predicted": 203.99, "actual": 199.0 },
    { "date": "2029-05-20", "predicted": 202.83, "actual": null }
  ]
}
```

`actual` is `null` for dates not yet in the dataset. Use this data to draw a predicted-vs-actual chart on the frontend.

---

## Dashboard

### GET /dashboard/summary
Aggregated stats for the current company.
```json
{
  "company_name": "Dev Company",
  "dataset_count": 1,
  "forecast_count": 3,
  "best_model": "hw",
  "best_mape": 5.58,
  "recent_forecasts": [ ...last 5 ForecastRunOut... ]
}
```

---

## Response schemas

### DatasetOut
```typescript
{ id, name, filename, row_count, columns: string[], uploaded_at }
```

### ForecastRunOut
```typescript
{
  id, dataset_id, model_name,
  use_holidays, use_weather, use_marketing, use_online_trends,
  forecast_start: string,   // ISO date
  forecast_days: number,
  mae: number | null,
  rmse: number | null,
  mape: number | null,      // percentage, e.g. 5.58 means 5.58%
  status: "pending" | "running" | "done" | "failed",
  error_message: string | null,
  started_at: string,
  completed_at: string | null
}
```

### PredictionPoint
```typescript
{ date: string, predicted: number, actual: number | null }
```

### ForecastDetail
```typescript
{ run: ForecastRunOut, predictions: PredictionPoint[] }
```

### DashboardSummary
```typescript
{
  company_name: string,
  dataset_count: number,
  forecast_count: number,
  best_model: string | null,
  best_mape: number | null,
  recent_forecasts: ForecastRunOut[]
}
```
