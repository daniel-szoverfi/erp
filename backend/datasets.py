"""
datasets.py — /datasets router: upload CSV, list, preview, delete.
"""

import json
import uuid
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status

from auth import get_current_company
from database import UPLOAD_DIR, get_db
from schemas import DatasetOut, DatasetPreview

router = APIRouter()

REQUIRED_COLS = {"Date", "Sales_Volume"}
MIN_ROWS = 100


def _row_to_dataset(row: dict) -> DatasetOut:
    return DatasetOut(
        id=row["id"],
        name=row["name"],
        filename=row["filename"],
        row_count=row["row_count"],
        columns=json.loads(row["columns"]),
        uploaded_at=row["uploaded_at"],
    )


@router.get("", response_model=list[DatasetOut])
async def list_datasets(
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    async with db.execute(
        "SELECT * FROM datasets WHERE company_id = ? ORDER BY uploaded_at DESC",
        (company["id"],),
    ) as cur:
        rows = await cur.fetchall()
    return [_row_to_dataset(dict(r)) for r in rows]


@router.post("/upload", response_model=DatasetOut, status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    file: UploadFile = File(...),
    name: str = Form(None),
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    # Read and validate CSV
    try:
        content = await file.read()
        import io
        df = pd.read_csv(io.BytesIO(content))
    except Exception:
        raise HTTPException(status_code=400, detail="File could not be parsed as CSV")

    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"CSV is missing required columns: {sorted(missing)}",
        )
    if len(df) < MIN_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"CSV must have at least {MIN_ROWS} rows (got {len(df)})",
        )

    # Save to disk
    dataset_name = name or Path(file.filename).stem
    safe_filename = f"{company['id']}_{uuid.uuid4().hex}.csv"
    save_path = UPLOAD_DIR / safe_filename
    save_path.write_bytes(content)

    cols_json = json.dumps(list(df.columns))
    async with db.execute(
        "INSERT INTO datasets (company_id, name, filename, row_count, columns) VALUES (?, ?, ?, ?, ?)",
        (company["id"], dataset_name, safe_filename, len(df), cols_json),
    ) as cur:
        dataset_id = cur.lastrowid
    await db.commit()

    async with db.execute(
        "SELECT * FROM datasets WHERE id = ?", (dataset_id,)
    ) as cur:
        row = await cur.fetchone()
    return _row_to_dataset(dict(row))


@router.get("/{dataset_id}", response_model=DatasetPreview)
async def preview_dataset(
    dataset_id: int,
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    async with db.execute(
        "SELECT * FROM datasets WHERE id = ? AND company_id = ?",
        (dataset_id, company["id"]),
    ) as cur:
        row = await cur.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    row = dict(row)
    csv_path = UPLOAD_DIR / row["filename"]
    df = pd.read_csv(csv_path, nrows=50)
    # Replace NaN with None so JSON serialises cleanly
    rows = df.where(pd.notna(df), None).to_dict(orient="records")

    return DatasetPreview(dataset=_row_to_dataset(row), rows=rows)


@router.post("/{dataset_id}/append", response_model=DatasetOut)
async def append_dataset(
    dataset_id: int,
    file: UploadFile = File(...),
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    """
    Append new rows to an existing dataset.

    The uploaded CSV must have the same columns as the original.
    Duplicate dates are dropped (existing rows take priority).
    After saving, actual values in forecast_predictions are back-filled
    for any forecast runs on this dataset whose dates are now covered.
    """
    async with db.execute(
        "SELECT * FROM datasets WHERE id = ? AND company_id = ?",
        (dataset_id, company["id"]),
    ) as cur:
        row = await cur.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    row = dict(row)
    csv_path = UPLOAD_DIR / row["filename"]

    # Parse new CSV
    try:
        content = await file.read()
        import io
        new_df = pd.read_csv(io.BytesIO(content), parse_dates=["Date"])
    except Exception:
        raise HTTPException(status_code=400, detail="File could not be parsed as CSV")

    missing = REQUIRED_COLS - set(new_df.columns)
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"CSV is missing required columns: {sorted(missing)}",
        )

    # Load existing data and merge (existing rows win on duplicate dates)
    existing_df = pd.read_csv(csv_path, parse_dates=["Date"])
    combined = (
        pd.concat([existing_df, new_df])
        .drop_duplicates(subset=["Date"], keep="first")
        .sort_values("Date")
        .reset_index(drop=True)
    )

    combined.to_csv(csv_path, index=False)

    # Update row count in DB
    await db.execute(
        "UPDATE datasets SET row_count = ? WHERE id = ?",
        (len(combined), dataset_id),
    )
    await db.commit()

    # Back-fill actuals into forecast_predictions for all runs on this dataset
    new_dates = set(new_df["Date"].dt.strftime("%Y-%m-%d").tolist())
    await _backfill_actuals(db, dataset_id, new_df, new_dates)

    async with db.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)) as cur:
        updated = await cur.fetchone()
    return _row_to_dataset(dict(updated))


async def _backfill_actuals(db, dataset_id: int, new_df: pd.DataFrame, new_dates: set):
    """
    For every forecast run tied to this dataset, update forecast_predictions.actual
    for any dates that are now present in new_df.
    """
    # Build a date → Sales_Volume lookup from the new data
    new_df = new_df.copy()
    new_df["_date_str"] = new_df["Date"].dt.strftime("%Y-%m-%d")
    actuals_map = dict(zip(new_df["_date_str"], new_df["Sales_Volume"]))

    # Find all runs for this dataset
    async with db.execute(
        "SELECT id FROM forecast_runs WHERE dataset_id = ? AND status = 'done'",
        (dataset_id,),
    ) as cur:
        run_rows = await cur.fetchall()

    for run_row in run_rows:
        run_id = run_row["id"]
        # Find predictions for this run where date is in the new data
        async with db.execute(
            "SELECT id, date FROM forecast_predictions WHERE run_id = ? AND date IN ({})".format(
                ",".join("?" * len(new_dates))
            ),
            (run_id, *new_dates),
        ) as cur:
            pred_rows = await cur.fetchall()

        for pred_row in pred_rows:
            actual = actuals_map.get(pred_row["date"])
            if actual is not None:
                await db.execute(
                    "UPDATE forecast_predictions SET actual = ? WHERE id = ?",
                    (float(actual), pred_row["id"]),
                )

    await db.commit()

    # Recompute metrics for affected runs
    for run_row in run_rows:
        run_id = run_row["id"]
        async with db.execute(
            "SELECT predicted, actual FROM forecast_predictions WHERE run_id = ? AND actual IS NOT NULL",
            (run_id,),
        ) as cur:
            rows_with_actuals = await cur.fetchall()

        if not rows_with_actuals:
            continue

        import numpy as np
        actuals_arr   = np.array([r["actual"]    for r in rows_with_actuals], dtype=float)
        predicted_arr = np.array([r["predicted"] for r in rows_with_actuals], dtype=float)

        mae  = float(np.mean(np.abs(actuals_arr - predicted_arr)))
        rmse = float(np.sqrt(np.mean((actuals_arr - predicted_arr) ** 2)))
        nonzero = actuals_arr != 0
        mape = float(np.mean(np.abs((actuals_arr[nonzero] - predicted_arr[nonzero]) / actuals_arr[nonzero])) * 100) if nonzero.any() else None

        await db.execute(
            "UPDATE forecast_runs SET mae=?, rmse=?, mape=? WHERE id=?",
            (mae, rmse, mape, run_id),
        )

    await db.commit()


@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_dataset(
    dataset_id: int,
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    async with db.execute(
        "SELECT * FROM datasets WHERE id = ? AND company_id = ?",
        (dataset_id, company["id"]),
    ) as cur:
        row = await cur.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    row = dict(row)
    csv_path = UPLOAD_DIR / row["filename"]
    if csv_path.exists():
        csv_path.unlink()

    await db.execute("DELETE FROM datasets WHERE id = ?", (dataset_id,))
    await db.commit()
