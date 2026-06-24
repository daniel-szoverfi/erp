"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { getDatasets, runForecast } from "@/lib/api"
import type { DatasetOut, ModelName } from "@/lib/types"
import { Loader2, Play } from "lucide-react"

const MODELS: { value: ModelName; label: string; eta: string; description: string; supports_factors: boolean }[] = [
  {
    value: "hw",
    label: "Holt-Winters",
    eta: "~5s",
    description: "Classic exponential smoothing. Best for data with a clear weekly rhythm and stable trend. Fast and reliable as a baseline. Does not use external factors.",
    supports_factors: false,
  },
  {
    value: "prophet",
    label: "Prophet",
    eta: "~20s",
    description: "Facebook's forecasting model. Handles holidays, trend changes, and seasonal patterns well. Good choice for retail data with promotional events.",
    supports_factors: true,
  },
  {
    value: "sarimax",
    label: "SARIMAX",
    eta: "~30s",
    description: "Statistical model that automatically selects the best AR/MA order. Works well when external factors (weather, promotions) have a direct linear impact on sales.",
    supports_factors: true,
  },
  {
    value: "prophetxgb",
    label: "Prophet + XGBoost",
    eta: "~45s",
    description: "Hybrid model: Prophet extracts trend and seasonality, then XGBoost refines predictions using all external features. Most powerful option for complex patterns.",
    supports_factors: true,
  },
  {
    value: "tbats",
    label: "TBATS",
    eta: "~2–3 min",
    description: "Handles multiple overlapping seasonal cycles (weekly + yearly). Best when your data has strong annual seasonality alongside weekly patterns. No external factors.",
    supports_factors: false,
  },
  {
    value: "ensemble",
    label: "Ensemble (weighted)",
    eta: "~2 min",
    description: "Runs Prophet, Holt-Winters, SARIMAX, and TBATS then averages their predictions. Most robust — reduces risk of any single model failing badly.",
    supports_factors: false,
  },
]

export function ForecastForm() {
  const router = useRouter()
  const [datasets, setDatasets] = useState<DatasetOut[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [datasetId, setDatasetId] = useState<string>("")
  const [model, setModel] = useState<ModelName>("hw")
  const [forecastStart, setForecastStart] = useState("")
  const [forecastDays, setForecastDays] = useState(90)
  const [useHolidays, setUseHolidays] = useState(true)
  const [useWeather, setUseWeather] = useState(true)
  const [useMarketing, setUseMarketing] = useState(false)
  const [useOnlineTrends, setUseOnlineTrends] = useState(false)

  useEffect(() => {
    getDatasets()
      .then(setDatasets)
      .catch(() => {})
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!datasetId || !forecastStart) return

    setLoading(true)
    setError(null)
    try {
      const run = await runForecast({
        dataset_id: Number(datasetId),
        model_name: model,
        forecast_start: forecastStart,
        forecast_days: forecastDays,
        use_holidays: useHolidays,
        use_weather: useWeather,
        use_marketing: useMarketing,
        use_online_trends: useOnlineTrends,
      })
      router.push(`/forecast/${run.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Forecast failed")
    } finally {
      setLoading(false)
    }
  }

  const selectedModel = MODELS.find((m) => m.value === model)
  const selectedDataset = datasets.find((d) => String(d.id) === datasetId)

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-lg">
      {/* Dataset */}
      <div className="space-y-1.5">
        <Label>Dataset</Label>
        <Select value={datasetId} onValueChange={setDatasetId} required>
          <SelectTrigger>
            <SelectValue placeholder="Select a dataset…" />
          </SelectTrigger>
          <SelectContent>
            {datasets.map((ds) => (
              <SelectItem key={ds.id} value={String(ds.id)}>
                {ds.name} ({ds.row_count.toLocaleString()} rows)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedDataset && (
          <p className="text-xs text-gray-400">
            Date range:{" "}
            <span className="text-gray-600 font-medium">
              {selectedDataset.min_date ?? "?"} → {selectedDataset.max_date ?? "?"}
            </span>
            {" "}· Use a date within this range for backtesting, or after it for future forecasting.
          </p>
        )}
      </div>

      {/* Model */}
      <div className="space-y-1.5">
        <Label>Model</Label>
        <Select value={model} onValueChange={(v) => setModel(v as ModelName)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODELS.map((m) => (
              <SelectItem key={m.value} value={m.value}>
                {m.label} <span className="text-gray-400 ml-1">{m.eta}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedModel && (
          <div className="rounded-md bg-gray-50 border border-gray-200 px-3 py-2.5 text-xs text-gray-600 leading-relaxed">
            {selectedModel.description}
            {!selectedModel.supports_factors && (
              <span className="block mt-1 text-gray-400">External factor toggles are ignored by this model.</span>
            )}
          </div>
        )}
      </div>

      {/* Forecast start */}
      <div className="space-y-1.5">
        <Label htmlFor="forecast-start">Forecast start date</Label>
        <Input
          id="forecast-start"
          type="date"
          value={forecastStart}
          onChange={(e) => setForecastStart(e.target.value)}
          min={selectedDataset?.min_date ?? undefined}
          required
        />
        <p className="text-xs text-gray-400">
          Model trains on all data before this date.
        </p>
      </div>

      {/* Forecast days */}
      <div className="space-y-1.5">
        <Label htmlFor="forecast-days">Forecast days</Label>
        <Input
          id="forecast-days"
          type="number"
          min={1}
          max={365}
          value={forecastDays}
          onChange={(e) => setForecastDays(Number(e.target.value))}
        />
      </div>

      {/* Factor toggles */}
      <div className="space-y-3">
        <Label className="text-sm font-medium">External factors</Label>
        <p className="text-xs text-gray-400 -mt-1">Only affect Prophet, SARIMAX, ProphetXGB</p>
        {[
          { id: "holidays", label: "Holidays & Events", value: useHolidays, setter: setUseHolidays },
          { id: "weather", label: "Weather (temp, humidity, rainfall)", value: useWeather, setter: setUseWeather },
          { id: "marketing", label: "Marketing Expenditure", value: useMarketing, setter: setUseMarketing },
          { id: "online", label: "Online Search Trends", value: useOnlineTrends, setter: setUseOnlineTrends },
        ].map(({ id, label, value, setter }) => (
          <div key={id} className="flex items-center justify-between">
            <Label htmlFor={id} className="font-normal text-sm cursor-pointer">{label}</Label>
            <Switch
              id={id}
              checked={value}
              onCheckedChange={setter}
              disabled={selectedModel && !selectedModel.supports_factors}
            />
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <Button type="submit" disabled={loading || !datasetId || !forecastStart} className="w-full">
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            Running forecast… ({selectedModel?.eta})
          </>
        ) : (
          <>
            <Play className="h-4 w-4 mr-2" />
            Run Forecast
          </>
        )}
      </Button>
    </form>
  )
}
