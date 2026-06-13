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

const MODELS: { value: ModelName; label: string; eta: string }[] = [
  { value: "hw", label: "Holt-Winters", eta: "~5s" },
  { value: "prophet", label: "Prophet", eta: "~20s" },
  { value: "sarimax", label: "SARIMAX", eta: "~30s" },
  { value: "prophetxgb", label: "Prophet + XGBoost", eta: "~45s" },
  { value: "tbats", label: "TBATS", eta: "~2–3 min" },
  { value: "ensemble", label: "Ensemble (weighted)", eta: "~2 min" },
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
                {m.label} <span className="text-muted-foreground ml-1">{m.eta}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selectedModel && (
          <p className="text-xs text-muted-foreground">Expected runtime: {selectedModel.eta}</p>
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
          required
        />
        <p className="text-xs text-muted-foreground">
          Model trains on all data before this date. Use a date within the dataset for backtesting.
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
        <p className="text-xs text-muted-foreground -mt-1">Only affect Prophet, SARIMAX, ProphetXGB</p>
        {[
          { id: "holidays", label: "Holidays & Events", value: useHolidays, setter: setUseHolidays },
          { id: "weather", label: "Weather (temp, humidity, rainfall)", value: useWeather, setter: setUseWeather },
          { id: "marketing", label: "Marketing Expenditure", value: useMarketing, setter: setUseMarketing },
          { id: "online", label: "Online Search Trends", value: useOnlineTrends, setter: setUseOnlineTrends },
        ].map(({ id, label, value, setter }) => (
          <div key={id} className="flex items-center justify-between">
            <Label htmlFor={id} className="font-normal text-sm cursor-pointer">{label}</Label>
            <Switch id={id} checked={value} onCheckedChange={setter} />
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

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
