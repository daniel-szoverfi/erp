import { getForecastDetail, getDatasets } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/status-badge"
import { ForecastChart } from "@/components/forecast-chart"
import { ForecastPoller } from "@/components/forecast-poller"
import { DownloadCsvButton } from "@/components/download-csv-button"
import { UploadActualsForm } from "@/components/upload-actuals-form"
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

  const actualsCount = predictions.filter((p) => p.actual !== null).length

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
    <div className="space-y-8 animate-fade-in-up">
      <ForecastPoller status={run.status as ForecastStatus} />
      <div className="flex items-center gap-3">
        <Link href="/forecasts" className="text-gray-400 hover:text-gray-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {run.model_name.toUpperCase()} Forecast
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {datasetName} · {run.forecast_start} · {run.forecast_days} days
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DownloadCsvButton
            predictions={predictions}
            filename={`forecast-${run.id}-${run.model_name}.csv`}
          />
          <StatusBadge status={run.status as ForecastStatus} />
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {metrics.map(({ label, value, note }) => (
          <Card key={label} className="hover:shadow-md cursor-default">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-gray-900">{value}</div>
              <p className="text-xs text-gray-400 mt-1">{note}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Predicted vs Actual</CardTitle>
        </CardHeader>
        <CardContent>
          <ForecastChart predictions={predictions} />
        </CardContent>
      </Card>

      {/* Upload Actuals */}
      <UploadActualsForm
        datasetId={run.dataset_id}
        totalDays={run.forecast_days}
        actualsCount={actualsCount}
      />

      <Separator />

      {/* Run details */}
      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Run Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Dataset</p>
              <p className="font-medium text-gray-800">{datasetName}</p>
            </div>
            <div>
              <p className="text-gray-500">Model</p>
              <p className="font-medium text-gray-800">{run.model_name.toUpperCase()}</p>
            </div>
            <div>
              <p className="text-gray-500">Forecast start</p>
              <p className="font-medium text-gray-800">{run.forecast_start}</p>
            </div>
            <div>
              <p className="text-gray-500">Days</p>
              <p className="font-medium text-gray-800">{run.forecast_days}</p>
            </div>
            {run.started_at && (
              <div>
                <p className="text-gray-500">Started</p>
                <p className="font-medium text-gray-800">{new Date(run.started_at).toLocaleString()}</p>
              </div>
            )}
            {run.completed_at && (
              <div>
                <p className="text-gray-500">Completed</p>
                <p className="font-medium text-gray-800">{new Date(run.completed_at).toLocaleString()}</p>
              </div>
            )}
          </div>

          <div>
            <p className="text-sm text-gray-500 mb-2">External factors used</p>
            <div className="flex flex-wrap gap-2">
              {factorToggles.map(({ label, active }) => (
                <Badge key={label} variant={active ? "success" : "muted"}>
                  {active ? "✓" : "✗"} {label}
                </Badge>
              ))}
            </div>
          </div>

          {run.error_message && (
            <div className="rounded-md bg-red-50 border border-red-200 p-3">
              <p className="text-sm text-red-600 font-medium">Error</p>
              <p className="text-sm text-red-500 mt-1">{run.error_message}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
