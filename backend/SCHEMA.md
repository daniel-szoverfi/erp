# ERP Database Schema

SQLite database at `Code/ERP/backend/erp.db`.

---

## Tables

### companies
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK AUTOINCREMENT | |
| name | TEXT UNIQUE NOT NULL | company display name |
| email | TEXT UNIQUE NOT NULL | login email |
| password_hash | TEXT NOT NULL | bcrypt |
| created_at | TEXT | datetime('now') |

### datasets
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK AUTOINCREMENT | |
| company_id | INTEGER FK → companies.id | |
| name | TEXT NOT NULL | user-given display name |
| filename | TEXT NOT NULL | `{company_id}_{uuid}.csv` stored in `uploads/` |
| row_count | INTEGER NOT NULL | updated on append |
| columns | TEXT NOT NULL | JSON array of column names |
| uploaded_at | TEXT | datetime('now') |

### forecast_runs
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK AUTOINCREMENT | |
| company_id | INTEGER FK → companies.id | |
| dataset_id | INTEGER FK → datasets.id | |
| model_name | TEXT NOT NULL | `prophet` / `hw` / `sarimax` / `prophetxgb` / `tbats` / `ensemble` |
| use_holidays | INTEGER | 0/1 toggle |
| use_weather | INTEGER | 0/1 toggle |
| use_marketing | INTEGER | 0/1 toggle |
| use_online_trends | INTEGER | 0/1 toggle |
| forecast_start | TEXT NOT NULL | ISO date — model trains on everything before this |
| forecast_days | INTEGER NOT NULL | number of days forecasted forward |
| mae | REAL | null for pure future forecasts (no actuals) |
| rmse | REAL | null for pure future forecasts |
| mape | REAL | null for pure future forecasts |
| status | TEXT | `pending` / `running` / `done` / `failed` |
| error_message | TEXT | set on failure |
| started_at | TEXT | datetime('now') |
| completed_at | TEXT | set when done or failed |

### forecast_predictions
| Column | Type | Notes |
|--------|------|-------|
| id | INTEGER PK AUTOINCREMENT | |
| run_id | INTEGER FK → forecast_runs.id ON DELETE CASCADE | |
| date | TEXT NOT NULL | ISO date, one row per forecasted day |
| predicted | REAL NOT NULL | model output |
| actual | REAL | null for future dates; back-filled automatically when the dataset is supplemented |

---

## Key relationships

```
companies ─< datasets ─< forecast_runs ─< forecast_predictions
```

- A company owns N datasets
- A dataset can have N forecast runs (different models, different start dates)
- A forecast run has exactly `forecast_days` prediction rows
- When a dataset is supplemented with new rows, `actual` is back-filled into all matching `forecast_predictions` rows for all runs on that dataset; metrics (mae/rmse/mape) are also recomputed

---

## Forecast modes

| Mode | Condition | Actuals | Metrics |
|------|-----------|---------|---------|
| Backtesting | `forecast_start` is within the dataset date range | present | computed |
| Future | `forecast_start` is past the dataset end | `null` initially | `null` until dataset is supplemented |
| Mixed | `forecast_start` is within dataset but `forecast_days` extends beyond | partial | computed on available actuals only |

---

## File storage

CSV files are stored at `Code/ERP/backend/uploads/{company_id}_{uuid}.csv`.  
The `datasets.filename` column holds the filename only (not the full path).  
`UPLOAD_DIR` is defined in `database.py` and resolved at runtime.
