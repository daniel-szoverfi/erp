import { getForecastDetail, getDatasets } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/status-badge"
import { ForecastChart } from "@/components/forecast-chart"
import { Separator } from "@/components/ui/separator"
import type { ForecastStatus } from "@/lib/types"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default async function ForecastDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { run, predictions } = await getForecastDetail(Number(id))

  let datasetName = `Dataset #${run.dataset_id}`
  try {
    const datasets = await getDatasets()
    const ds = datasets.find((d) => d.id === run.dataset_id)
    if (ds) datasetName = ds.name
  } catch {}

  const metrics = [
    { label: "MAPE", value: run.mape !== null ? `${run.mape.toFixed(2)}%` : "N/A", note: "Mean abs % error" },
    { label: "MAE", value: run.mae !== null ? run.mae.toFixed(2) : "N/A", note: "Mean abs error" },
    { label: "RMSE", value: run.rmse !== null ? run.rmse.toFixed(2) : "N/A", note: "Root mean squared error" },
  ]

  const factorToggles = [
    { label: "Holidays", active: run.use_holidays },
    { label: "Weather", active: run.use_weather },
    { label: "Marketing", active: run.use_marketing },
    { label: "Online Trends", active: run.use_online_trends },
  ]

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <Link href="/dashboard" className="text-slate-400 hover:text-slate-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {run.model_name.toUpperCase()} Forecast
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {datasetName} · {run.forecast_start} · {run.forecast_days} days
          </p>
        </div>
        <div className="ml-auto">
          <StatusBadge status={run.status as ForecastStatus} />
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map(({ label, value, note }) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{value}</div>
              <p className="text-xs text-muted-foreground mt-1">{note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Predicted vs Actual</CardTitle>
        </CardHeader>
        <CardContent>
          <ForecastChart predictions={predictions} />
        </CardContent>
      </Card>

      <Separator />

      {/* Run details */}
      <Card>
        <CardHeader>
          <CardTitle>Run Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Dataset</p>
              <p className="font-medium">{datasetName}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Model</p>
              <p className="font-medium">{run.model_name.toUpperCase()}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Forecast start</p>
              <p className="font-medium">{run.forecast_start}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Days</p>
              <p className="font-medium">{run.forecast_days}</p>
            </div>
            {run.started_at && (
              <div>
                <p className="text-muted-foreground">Started</p>
                <p className="font-medium">{new Date(run.started_at).toLocaleString()}</p>
              </div>
            )}
            {run.completed_at && (
              <div>
                <p className="text-muted-foreground">Completed</p>
                <p className="font-medium">{new Date(run.completed_at).toLocaleString()}</p>
              </div>
            )}
          </div>

          <div>
            <p className="text-sm text-muted-foreground mb-2">External factors used</p>
            <div className="flex flex-wrap gap-2">
              {factorToggles.map(({ label, active }) => (
                <Badge key={label} variant={active ? "success" : "muted"}>
                  {active ? "✓" : "✗"} {label}
                </Badge>
              ))}
            </div>
          </div>

          {run.error_message && (
            <div className="rounded-md bg-destructive/10 p-3">
              <p className="text-sm text-destructive font-medium">Error</p>
              <p className="text-sm text-destructive/80 mt-1">{run.error_message}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
