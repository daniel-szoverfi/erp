# ERP Backend — Testing Guide

Backend runs at `http://localhost:8000`  
Swagger UI: `http://localhost:8000/docs`

---

## Start the backend

```bash
cd "G:/My Drive/OneShot/Code/ERP/backend"
C:\Python313\python.exe -m uvicorn main:app --reload --port 8000
```

If dependencies are missing first run:
```bash
C:\Python313\python.exe -m pip install -r requirements.txt
```

---

## DEV_MODE (no auth required)

The `.env` file ships with `DEV_MODE=true`. When this is set:

- Every protected endpoint works **without an Authorization header**
- All requests are attributed to a virtual "Dev Company" (id=9999)
- To disable, set `DEV_MODE=false` in `.env` and restart the server

---

## Testing in Swagger UI

Open `http://localhost:8000/docs` in your browser.

### With DEV_MODE=true (simplest)

Just click any endpoint, hit **Try it out**, fill in the body, and click **Execute**.  
No token needed.

### With DEV_MODE=false (real auth flow)

1. Expand **POST /auth/signup**, click **Try it out**
2. Fill in the body and execute:
   ```json
   { "name": "Test Co", "email": "test@test.com", "password": "secret123" }
   ```
3. Copy the `access_token` from the response
4. Click the **Authorize** button (top right, lock icon)
5. In the **BearerAuth** field paste the token and click **Authorize**
6. All subsequent requests will include the token automatically

---

## Testing in Postman

### Setup — DEV_MODE=true

No setup needed. Skip straight to the endpoint calls below.

### Setup — DEV_MODE=false

1. Create a new request: **POST** `http://localhost:8000/auth/signup`
2. Body → raw → JSON:
   ```json
   { "name": "Test Co", "email": "test@test.com", "password": "secret123" }
   ```
3. Send. Copy the `access_token` from the response.
4. In any subsequent request go to **Authorization** tab → Type: **Bearer Token** → paste the token.

Or set it once at the Collection level: open the Collection → Authorization → Bearer Token → paste.

---

## Endpoint Reference

### Health

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/` | No | Health check |

**Expected response:**
```json
{ "status": "ok", "message": "ERP API — visit /docs for Swagger UI" }
```

---

### Auth

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/signup` | No | Register a new company |
| POST | `/auth/login` | No | Login, receive JWT |
| GET | `/auth/me` | Yes | Get current company info |

**POST /auth/signup**
```json
{ "name": "Test Co", "email": "test@test.com", "password": "secret123" }
```

**POST /auth/login**
```json
{ "email": "test@test.com", "password": "secret123" }
```

Response for both:
```json
{ "access_token": "<jwt>", "token_type": "bearer" }
```

---

### Datasets

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/datasets` | Yes | List all uploaded datasets |
| POST | `/datasets/upload` | Yes | Upload a CSV file |
| GET | `/datasets/{id}` | Yes | Preview first 50 rows |
| DELETE | `/datasets/{id}` | Yes | Delete dataset and file |

**POST /datasets/upload** — multipart form:

*Swagger:* click Try it out → pick a file under `file` → optionally fill `name` → Execute.

*Postman:* Body → form-data:
- Key: `file`, Type: File → select a CSV from `Data/`
- Key: `name`, Type: Text → `My Dataset` (optional)

The CSV must have at least the columns `Date` and `Sales_Volume` and at least 100 rows.  
Any of the 3 project CSVs in `Data/` work directly.

---

### Forecasting

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/forecast/run` | Yes | Run a model on a dataset |
| GET | `/forecast/results` | Yes | List all forecast runs |
| GET | `/forecast/results/{id}` | Yes | Get run detail + predictions |

**POST /forecast/run**
```json
{
  "dataset_id": 1,
  "model_name": "hw",
  "use_holidays": true,
  "use_weather": true,
  "use_marketing": false,
  "use_online_trends": false,
  "test_days": 90
}
```

`model_name` options: `prophet`, `hw`, `sarimax`, `prophetxgb`, `tbats`, `ensemble`

> Note: this runs synchronously. `hw` finishes in ~5s; `sarimax`/`prophet` take 20-60s; `tbats` can take 2-3 min.

**GET /forecast/results** — optional query params:
- `?dataset_id=1` — filter by dataset
- `?model_name=hw` — filter by model

---

### Dashboard

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/dashboard/summary` | Yes | Aggregated stats for current company |

Response includes dataset count, forecast count, best model (lowest MAPE), and 5 most recent runs.

---

## Recommended Test Sequence

1. `GET /` — confirm the server is running
2. `POST /datasets/upload` — upload `Data/flower_market_dataset.csv`, note the returned `id`
3. `GET /datasets` — confirm it appears
4. `GET /datasets/1` — preview the first 50 rows
5. `POST /forecast/run` — run `hw` on dataset id from step 2
6. `GET /forecast/results` — confirm status is `done`
7. `GET /forecast/results/1` — inspect the predictions array
8. `GET /dashboard/summary` — see aggregated stats

---

## Switching DEV_MODE off

Edit `.env`:
```
DEV_MODE=false
```

Restart the server. All protected endpoints will now require a valid Bearer token.  
Use `/auth/signup` then `/auth/login` to get one.
