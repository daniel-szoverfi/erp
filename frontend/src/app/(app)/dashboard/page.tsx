import { getDashboardSummary } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { StatusBadge } from "@/components/status-badge"
import { Database, TrendingUp, Trophy, BarChart3 } from "lucide-react"
import type { ForecastStatus } from "@/lib/types"
import Link from "next/link"

export default async function DashboardPage() {
  let summary
  try {
    summary = await getDashboardSummary()
  } catch {
    summary = {
      company_name: "Dev Company",
      dataset_count: 0,
      forecast_count: 0,
      best_model: null,
      best_mape: null,
      recent_forecasts: [],
    }
  }

  const statCards = [
    {
      title: "Datasets",
      value: summary.dataset_count,
      icon: Database,
      description: "Uploaded time series",
    },
    {
      title: "Forecast Runs",
      value: summary.forecast_count,
      icon: TrendingUp,
      description: "Total runs",
    },
    {
      title: "Best Model",
      value: summary.best_model?.toUpperCase() ?? "—",
      icon: Trophy,
      description: "Lowest MAPE",
    },
    {
      title: "Best MAPE",
      value: summary.best_mape !== null ? `${summary.best_mape.toFixed(2)}%` : "—",
      icon: BarChart3,
      description: "Mean absolute % error",
    },
  ]

  return (
    <div className="space-y-8 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">{summary.company_name}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ title, value, icon: Icon, description }) => (
          <Card
            key={title}
            className="hover:shadow-md cursor-default"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
              <Icon className="h-4 w-4 text-gray-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{value}</div>
              <p className="text-xs text-gray-400 mt-1">{description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent forecasts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900">Recent Forecast Runs</CardTitle>
        </CardHeader>
        <CardContent>
          {summary.recent_forecasts.length === 0 ? (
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
                  <TableHead>Start Date</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>MAPE</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Run at</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.recent_forecasts.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell>
                      <Link href={`/forecast/${run.id}`} className="font-medium text-blue-600 hover:text-blue-700 hover:underline">
                        {run.model_name.toUpperCase()}
                      </Link>
                    </TableCell>
                    <TableCell className="text-gray-600">{run.forecast_start}</TableCell>
                    <TableCell className="text-gray-600">{run.forecast_days}</TableCell>
                    <TableCell className="font-medium text-gray-700">
                      {run.mape !== null ? `${run.mape.toFixed(2)}%` : "—"}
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
