"""
database.py — SQLite connection management via aiosqlite.
Creates 3 tables: companies, datasets, forecast_runs.
"""

import aiosqlite
from pathlib import Path

DB_PATH = Path(__file__).parent / "erp.db"
UPLOAD_DIR = Path(__file__).parent / "uploads"

CREATE_COMPANIES = """
CREATE TABLE IF NOT EXISTS companies (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL UNIQUE,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
)
"""

CREATE_DATASETS = """
CREATE TABLE IF NOT EXISTS datasets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id  INTEGER NOT NULL REFERENCES companies(id),
    name        TEXT    NOT NULL,
    filename    TEXT    NOT NULL,
    row_count   INTEGER NOT NULL,
    columns     TEXT    NOT NULL,
    min_date    TEXT,
    max_date    TEXT,
    uploaded_at TEXT    NOT NULL DEFAULT (datetime('now'))
)
"""

CREATE_FORECAST_RUNS = """
CREATE TABLE IF NOT EXISTS forecast_runs (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id        INTEGER NOT NULL REFERENCES companies(id),
    dataset_id        INTEGER NOT NULL REFERENCES datasets(id),
    model_name        TEXT    NOT NULL,
    use_holidays      INTEGER NOT NULL DEFAULT 1,
    use_weather       INTEGER NOT NULL DEFAULT 1,
    use_marketing     INTEGER NOT NULL DEFAULT 1,
    use_online_trends INTEGER NOT NULL DEFAULT 1,
    forecast_start    TEXT    NOT NULL,
    forecast_days     INTEGER NOT NULL DEFAULT 90,
    mae               REAL,
    rmse              REAL,
    mape              REAL,
    status            TEXT    NOT NULL DEFAULT 'pending',
    error_message     TEXT,
    started_at        TEXT    NOT NULL DEFAULT (datetime('now')),
    completed_at      TEXT
)
"""

CREATE_FORECAST_PREDICTIONS = """
CREATE TABLE IF NOT EXISTS forecast_predictions (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id    INTEGER NOT NULL REFERENCES forecast_runs(id) ON DELETE CASCADE,
    date      TEXT    NOT NULL,
    predicted REAL    NOT NULL,
    actual    REAL,
    lower     REAL,
    upper     REAL
)
"""


async def init_db():
    UPLOAD_DIR.mkdir(exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("PRAGMA foreign_keys = ON")
        await db.execute(CREATE_COMPANIES)
        await db.execute(CREATE_DATASETS)
        await db.execute(CREATE_FORECAST_RUNS)
        await db.execute(CREATE_FORECAST_PREDICTIONS)
        # Migrate: add new columns if they don't exist yet
        migrations = [
            ("datasets", "min_date", "TEXT"),
            ("datasets", "max_date", "TEXT"),
            ("forecast_predictions", "lower", "REAL"),
            ("forecast_predictions", "upper", "REAL"),
        ]
        for table, col, typ in migrations:
            try:
                await db.execute(f"ALTER TABLE {table} ADD COLUMN {col} {typ}")
            except Exception:
                pass  # column already exists
        await db.commit()


async def get_db():
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        yield db
