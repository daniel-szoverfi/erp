"""
forecasting.py — /forecast router: run models, list results, get detail.

Predictions are stored in forecast_predictions (one row per day) so they can
be queried independently and enriched with actuals when new data arrives.
"""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status

from auth import get_current_company
from database import UPLOAD_DIR, get_db
from schemas import ForecastDetail, ForecastRequest, ForecastRunOut, PredictionPoint

router = APIRouter()


def _row_to_run(row: dict) -> ForecastRunOut:
    return ForecastRunOut(
        id=row["id"],
        dataset_id=row["dataset_id"],
        model_name=row["model_name"],
        use_holidays=bool(row["use_holidays"]),
        use_weather=bool(row["use_weather"]),
        use_marketing=bool(row["use_marketing"]),
        use_online_trends=bool(row["use_online_trends"]),
        forecast_start=row["forecast_start"],
        forecast_days=row["forecast_days"],
        mae=row["mae"],
        rmse=row["rmse"],
        mape=row["mape"],
        status=row["status"],
        error_message=row["error_message"],
        started_at=row["started_at"],
        completed_at=row["completed_at"],
    )


@router.post("/run", response_model=ForecastRunOut)
async def run_forecast(
    body: ForecastRequest,
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    # Verify dataset belongs to this company
    async with db.execute(
        "SELECT * FROM datasets WHERE id = ? AND company_id = ?",
        (body.dataset_id, company["id"]),
    ) as cur:
        dataset_row = await cur.fetchone()
    if dataset_row is None:
        raise HTTPException(status_code=404, detail="Dataset not found")

    dataset_row = dict(dataset_row)
    csv_path = str(UPLOAD_DIR / dataset_row["filename"])

    # Insert run record with status='running'
    async with db.execute(
        """INSERT INTO forecast_runs
           (company_id, dataset_id, model_name,
            use_holidays, use_weather, use_marketing, use_online_trends,
            forecast_start, forecast_days, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'running')""",
        (
            company["id"], body.dataset_id, body.model_name,
            int(body.use_holidays), int(body.use_weather),
            int(body.use_marketing), int(body.use_online_trends),
            body.forecast_start, body.forecast_days,
        ),
    ) as cur:
        run_id = cur.lastrowid
    await db.commit()

    # Run the forecast (synchronous — models run in 10-60s)
    try:
        from predictor import run_forecast as _run

        result = _run(
            csv_path=csv_path,
            model_name=body.model_name,
            forecast_start=body.forecast_start,
            forecast_days=body.forecast_days,
            use_holidays=body.use_holidays,
            use_weather=body.use_weather,
            use_marketing=body.use_marketing,
            use_online_trends=body.use_online_trends,
        )

        now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        await db.execute(
            """UPDATE forecast_runs
               SET mae=?, rmse=?, mape=?, status='done', completed_at=?
               WHERE id=?""",
            (result["mae"], result["rmse"], result["mape"], now, run_id),
        )

        # Save per-day predictions (including confidence intervals if available)
        await db.executemany(
            "INSERT INTO forecast_predictions (run_id, date, predicted, actual, lower, upper) VALUES (?, ?, ?, ?, ?, ?)",
            [
                (run_id, p["date"], p["predicted"], p["actual"], p.get("lower"), p.get("upper"))
                for p in result["predictions"]
            ],
        )

    except Exception as exc:
        now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
        await db.execute(
            "UPDATE forecast_runs SET status='failed', error_message=?, completed_at=? WHERE id=?",
            (str(exc)[:1000], now, run_id),
        )

    await db.commit()

    async with db.execute("SELECT * FROM forecast_runs WHERE id=?", (run_id,)) as cur:
        row = await cur.fetchone()
    return _row_to_run(dict(row))


@router.get("/results", response_model=list[ForecastRunOut])
async def list_results(
    dataset_id: int | None = Query(None),
    model_name: str | None = Query(None),
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    sql = "SELECT * FROM forecast_runs WHERE company_id = ?"
    params: list = [company["id"]]
    if dataset_id is not None:
        sql += " AND dataset_id = ?"
        params.append(dataset_id)
    if model_name is not None:
        sql += " AND model_name = ?"
        params.append(model_name)
    sql += " ORDER BY started_at DESC"

    async with db.execute(sql, params) as cur:
        rows = await cur.fetchall()
    return [_row_to_run(dict(r)) for r in rows]


@router.get("/results/{run_id}", response_model=ForecastDetail)
async def get_result(
    run_id: int,
    company: dict = Depends(get_current_company),
    db=Depends(get_db),
):
    async with db.execute(
        "SELECT * FROM forecast_runs WHERE id = ? AND company_id = ?",
        (run_id, company["id"]),
    ) as cur:
        row = await cur.fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Forecast run not found")

    async with db.execute(
        "SELECT date, predicted, actual, lower, upper FROM forecast_predictions WHERE run_id = ? ORDER BY date",
        (run_id,),
    ) as cur:
        pred_rows = await cur.fetchall()

    predictions = [
        PredictionPoint(
            date=r["date"], predicted=r["predicted"], actual=r["actual"],
            lower=r["lower"], upper=r["upper"],
        )
        for r in pred_rows
    ]
    return ForecastDetail(run=_row_to_run(dict(row)), predictions=predictions)
