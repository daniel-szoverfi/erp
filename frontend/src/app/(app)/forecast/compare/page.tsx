"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { getDatasets, runForecast } from "@/lib/api"
import type { DatasetOut, ForecastRunOut, ModelName } from "@/lib/types"
import { Loader2, Play, CheckCircle2, XCircle, Trophy } from "lucide-react"
import Link from "next/link"

const MODELS: { value: ModelName; label: string; eta: string }[] = [
  { value: "hw", label: "Holt-Winters", eta: "~5s" },
  { value: "prophet", label: "Prophet", eta: "~20s" },
  { value: "sarimax", label: "SARIMAX", eta: "~30s" },
  { value: "prophetxgb", label: "Prophet + XGBoost", eta: "~45s" },
  { value: "tbats", label: "TBATS", eta: "~2–3 min" },
  { value: "ensemble", label: "Ensemble", eta: "~2 min" },
]

type ModelResult = {
  model: ModelName
  label: string
  status: "waiting" | "running" | "done" | "failed"
  run?: ForecastRunOut
  error?: string
}

export default function ComparePage() {
  const [datasets, setDatasets] = useState<DatasetOut[]>([])
  const [datasetId, setDatasetId] = useState("")
  const [forecastStart, setForecastStart] = useState("")
  const [forecastDays, setForecastDays] = useState(90)
  const [useHolidays, setUseHolidays] = useState(true)
  const [useWeather, setUseWeather] = useState(true)
  const [useMarketing, setUseMarketing] = useState(false)
  const [useOnlineTrends, setUseOnlineTrends] = useState(false)

  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<ModelResult[]>([])

  useEffect(() => {
    getDatasets().then(setDatasets).catch(() => {})
  }, [])

  const selectedDataset = datasets.find((d) => String(d.id) === datasetId)

  async function handleRun(e: React.FormEvent) {
    e.preventDefault()
    if (!datasetId || !forecastStart) return

    const initial: ModelResult[] = MODELS.map((m) => ({
      model: m.value,
      label: m.label,
      status: "waiting",
    }))
    setResults(initial)
    setRunning(true)

    for (const m of MODELS) {
      setResults((prev) =>
        prev.map((r) => (r.model === m.value ? { ...r, status: "running" } : r))
      )
      try {
        const run = await runForecast({
          dataset_id: Number(datasetId),
          model_name: m.value,
          forecast_start: forecastStart,
          forecast_days: forecastDays,
          use_holidays: useHolidays,
          use_weather: useWeather,
          use_marketing: useMarketing,
          use_online_trends: useOnlineTrends,
        })
        setResults((prev) =>
          prev.map((r) =>
            r.model === m.value ? { ...r, status: run.status === "failed" ? "failed" : "done", run, error: run.error_message ?? undefined } : r
          )
        )
      } catch (err) {
        setResults((prev) =>
          prev.map((r) =>
            r.model === m.value
              ? { ...r, status: "failed", error: err instanceof Error ? err.message : "Failed" }
              : r
          )
        )
      }
    }
    setRunning(false)
  }

  const doneResults = results.filter((r) => r.status === "done" && r.run?.mape !== null)
  const bestMape = doneResults.length > 0 ? Math.min(...doneResults.map((r) => r.run!.mape!)) : null

  return (
    <div className="space-y-8 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Compare Models</h1>
        <p className="text-sm text-gray-500 mt-1">Run all 6 models on the same dataset and compare results</p>
      </div>

      {/* Config form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRun} className="space-y-5 max-w-lg">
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
                  Range: <span className="text-gray-600 font-medium">{selectedDataset.min_date} → {selectedDataset.max_date}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="cmp-start">Forecast start</Label>
                <Input
                  id="cmp-start"
                  type="date"
                  value={forecastStart}
                  onChange={(e) => setForecastStart(e.target.value)}
                  min={selectedDataset?.min_date ?? undefined}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cmp-days">Days</Label>
                <Input
                  id="cmp-days"
                  type="number"
                  min={1}
                  max={365}
                  value={forecastDays}
                  onChange={(e) => setForecastDays(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">External factors</Label>
              {[
                { id: "cmp-holidays", label: "Holidays", value: useHolidays, setter: setUseHolidays },
                { id: "cmp-weather", label: "Weather", value: useWeather, setter: setUseWeather },
                { id: "cmp-marketing", label: "Marketing", value: useMarketing, setter: setUseMarketing },
                { id: "cmp-online", label: "Online Trends", value: useOnlineTrends, setter: setUseOnlineTrends },
              ].map(({ id, label, value, setter }) => (
                <div key={id} className="flex items-center justify-between">
                  <Label htmlFor={id} className="font-normal text-sm">{label}</Label>
                  <Switch id={id} checked={value} onCheckedChange={setter} />
                </div>
              ))}
            </div>

            <Button type="submit" disabled={running || !datasetId || !forecastStart} className="w-full">
              {running ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Running…</>
              ) : (
                <><Play className="h-4 w-4 mr-2" />Run All 6 Models</>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Results table */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-gray-900">Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Model</th>
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">MAPE</th>
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">MAE</th>
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">RMSE</th>
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                    <th className="text-left h-10 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wide"></th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => {
                    const isBest = r.run?.mape !== null && r.run?.mape === bestMape
                    return (
                      <tr key={r.model} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="p-4 font-medium text-gray-900 flex items-center gap-2">
                          {isBest && <Trophy className="h-3.5 w-3.5 text-amber-500" />}
                          {r.label}
                        </td>
                        <td className="p-4">
                          {r.status === "running" ? (
                            <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                          ) : r.status === "waiting" ? (
                            <span className="text-gray-300">—</span>
                          ) : r.run?.mape !== null && r.run?.mape !== undefined ? (
                            <span className={isBest ? "font-bold text-blue-600" : "text-gray-700"}>
                              {r.run.mape.toFixed(2)}%
                            </span>
                          ) : (
                            <span className="text-gray-400">N/A</span>
                          )}
                        </td>
                        <td className="p-4 text-gray-600">
                          {r.run?.mae !== null && r.run?.mae !== undefined ? r.run.mae.toFixed(2) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="p-4 text-gray-600">
                          {r.run?.rmse !== null && r.run?.rmse !== undefined ? r.run.rmse.toFixed(2) : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="p-4">
                          {r.status === "waiting" && <Badge variant="muted">Waiting</Badge>}
                          {r.status === "running" && <Badge variant="warning">Running</Badge>}
                          {r.status === "done" && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Done
                            </span>
                          )}
                          {r.status === "failed" && (
                            <span className="inline-flex items-center gap-1 text-red-600 text-xs font-medium">
                              <XCircle className="h-3.5 w-3.5" /> Failed
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          {r.run && r.status === "done" && (
                            <Link
                              href={`/forecast/${r.run.id}`}
                              className="text-xs text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              View →
                            </Link>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!running && doneResults.length > 0 && bestMape !== null && (
              <p className="text-xs text-gray-500 mt-4 px-4">
                Best model: <span className="font-semibold text-gray-800">{doneResults.find((r) => r.run?.mape === bestMape)?.label}</span> with MAPE {bestMape.toFixed(2)}%
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
