import type {
  TokenResponse,
  CompanyOut,
  DatasetOut,
  DatasetPreview,
  AppendResult,
  ForecastRequest,
  ForecastRunOut,
  ForecastDetail,
  DashboardSummary,
} from "./types"

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.body && !(options.body instanceof FormData)
      ? { "Content-Type": "application/json" }
      : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  })

  if (!res.ok) {
    const err = await res.text()
    throw new Error(err || `HTTP ${res.status}`)
  }

  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// ── Auth ─────────────────────────────────────────────────────────────────────

export async function login(email: string, password: string): Promise<TokenResponse> {
  return apiFetch<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  })
}

export async function signup(name: string, email: string, password: string): Promise<TokenResponse> {
  return apiFetch<TokenResponse>("/auth/signup", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  })
}

export async function getMe(token?: string): Promise<CompanyOut> {
  return apiFetch<CompanyOut>("/auth/me", {}, token)
}

export async function updateProfile(data: {
  name?: string
  email?: string
  current_password?: string
  new_password?: string
}): Promise<CompanyOut> {
  return apiFetch<CompanyOut>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(data),
  })
}

// ── Datasets ─────────────────────────────────────────────────────────────────

export async function getDatasets(token?: string): Promise<DatasetOut[]> {
  return apiFetch<DatasetOut[]>("/datasets", {}, token)
}

export async function getDataset(id: number, token?: string): Promise<DatasetPreview> {
  return apiFetch<DatasetPreview>(`/datasets/${id}`, {}, token)
}

export async function uploadDataset(file: File, name?: string): Promise<DatasetOut> {
  const form = new FormData()
  form.append("file", file)
  if (name) form.append("name", name)
  return apiFetch<DatasetOut>("/datasets/upload", { method: "POST", body: form })
}

export async function appendDataset(id: number, file: File): Promise<AppendResult> {
  const form = new FormData()
  form.append("file", file)
  return apiFetch<AppendResult>(`/datasets/${id}/append`, { method: "POST", body: form })
}

export async function deleteDataset(id: number): Promise<void> {
  return apiFetch<void>(`/datasets/${id}`, { method: "DELETE" })
}

// ── Forecasting ───────────────────────────────────────────────────────────────

export async function runForecast(req: ForecastRequest): Promise<ForecastRunOut> {
  return apiFetch<ForecastRunOut>("/forecast/run", {
    method: "POST",
    body: JSON.stringify(req),
  })
}

export async function getForecastResults(
  datasetId?: number,
  modelName?: string,
  token?: string
): Promise<ForecastRunOut[]> {
  const params = new URLSearchParams()
  if (datasetId) params.set("dataset_id", String(datasetId))
  if (modelName) params.set("model_name", modelName)
  const qs = params.toString() ? `?${params}` : ""
  return apiFetch<ForecastRunOut[]>(`/forecast/results${qs}`, {}, token)
}

export async function getForecastDetail(runId: number, token?: string): Promise<ForecastDetail> {
  return apiFetch<ForecastDetail>(`/forecast/results/${runId}`, {}, token)
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export async function getDashboardSummary(token?: string): Promise<DashboardSummary> {
  return apiFetch<DashboardSummary>("/dashboard/summary", {}, token)
}
