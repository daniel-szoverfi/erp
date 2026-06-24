import { getForecastResults, getDatasets } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/status-badge"
import { TrendingUp } from "lucide-react"
import type { ForecastStatus } from "@/lib/types"
import Link from "next/link"

export default async function ForecastsPage() {
  let runs: Awaited<ReturnType<typeof getForecastResults>> = []
  let datasets: Awaited<ReturnType<typeof getDatasets>> = []

  try {
    ;[runs, datasets] = await Promise.all([getForecastResults(), getDatasets()])
  } catch {}

  const datasetMap = Object.fromEntries(datasets.map((d) => [d.id, d.name]))

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Forecast History</h1>
        <p className="text-sm text-gray-500 mt-1">All forecast runs across your datasets</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">
            {runs.length > 0 ? `${runs.length} run${runs.length === 1 ? "" : "s"}` : "No runs yet"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <TrendingUp className="h-10 w-10 text-gray-300 mx-auto" />
              <p className="text-sm text-gray-400">
                No forecasts yet.{" "}
                <Link href="/forecast/new" className="text-blue-600 hover:text-blue-700 hover:underline">
                  Run your first forecast →
                </Link>
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Model</TableHead>
                  <TableHead>Dataset</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>MAPE</TableHead>
                  <TableHead>MAE</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Run at</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell>
                      <Link
                        href={`/forecast/${run.id}`}
                        className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        {run.model_name.toUpperCase()}
                      </Link>
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {datasetMap[run.dataset_id] ?? `#${run.dataset_id}`}
                    </TableCell>
                    <TableCell className="text-gray-600">{run.forecast_start}</TableCell>
                    <TableCell className="text-gray-600">{run.forecast_days}</TableCell>
                    <TableCell className="font-medium text-gray-700">
                      {run.mape !== null ? `${run.mape.toFixed(2)}%` : "—"}
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {run.mae !== null ? run.mae.toFixed(2) : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={run.status as ForecastStatus} />
                    </TableCell>
                    <TableCell className="text-gray-400 text-xs">
                      {new Date(run.started_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
