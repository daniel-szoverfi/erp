export type ModelName = "prophet" | "hw" | "sarimax" | "prophetxgb" | "tbats" | "ensemble"
export type ForecastStatus = "pending" | "running" | "done" | "failed"

export interface TokenResponse {
  access_token: string
  token_type: string
}

export interface CompanyOut {
  id: number
  name: string
  email: string
  created_at: string
}

export interface DatasetOut {
  id: number
  name: string
  filename: string
  row_count: number
  columns: string[]
  min_date: string | null
  max_date: string | null
  uploaded_at: string
}

export interface DatasetQuality {
  total_rows: number
  date_gaps: number
  duplicate_dates: number
  missing_values: Record<string, number>
}

export interface DatasetPreview {
  dataset: DatasetOut
  rows: Record<string, unknown>[]
  quality: DatasetQuality
}

export interface AppendResult {
  dataset: DatasetOut
  rows_added: number
  rows_skipped: number
}

export interface ForecastRequest {
  dataset_id: number
  model_name: ModelName
  forecast_start: string
  forecast_days: number
  use_holidays: boolean
  use_weather: boolean
  use_marketing: boolean
  use_online_trends: boolean
}

export interface ForecastRunOut {
  id: number
  dataset_id: number
  model_name: string
  use_holidays: boolean
  use_weather: boolean
  use_marketing: boolean
  use_online_trends: boolean
  forecast_start: string
  forecast_days: number
  mae: number | null
  rmse: number | null
  mape: number | null
  status: ForecastStatus
  error_message: string | null
  started_at: string
  completed_at: string | null
}

export interface PredictionPoint {
  date: string
  predicted: number
  actual: number | null
  lower: number | null
  upper: number | null
}

export interface ForecastDetail {
  run: ForecastRunOut
  predictions: PredictionPoint[]
}

export interface DashboardSummary {
  company_name: string
  dataset_count: number
  forecast_count: number
  best_model: string | null
  best_mape: number | null
  recent_forecasts: ForecastRunOut[]
}
