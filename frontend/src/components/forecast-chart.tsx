"use client"

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js"
import { Line } from "react-chartjs-2"
import { format, parseISO } from "date-fns"
import type { PredictionPoint } from "@/lib/types"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend)

export function ForecastChart({ predictions }: { predictions: PredictionPoint[] }) {
  const labels = predictions.map((p) => format(parseISO(p.date), "MMM d"))

  const predictedData = predictions.map((p) => p.predicted)

  // Only include actual points that are non-null (leave null as null for spanGaps: false)
  const actualData = predictions.map((p) => p.actual)

  const data = {
    labels,
    datasets: [
      {
        label: "Predicted",
        data: predictedData,
        borderColor: "rgb(99, 102, 241)",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.3,
      },
      {
        label: "Actual",
        data: actualData,
        borderColor: "rgb(16, 185, 129)",
        backgroundColor: "rgba(16, 185, 129, 0.1)",
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        tension: 0.3,
        spanGaps: false,
      },
    ],
  }

  const options = {
    responsive: true,
    interaction: {
      mode: "index" as const,
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top" as const,
      },
      title: {
        display: false,
      },
    },
    scales: {
      x: {
        ticks: {
          maxTicksLimit: 12,
          maxRotation: 0,
        },
        grid: {
          display: false,
        },
      },
      y: {
        title: {
          display: true,
          text: "Sales Volume",
        },
      },
    },
  }

  return <Line data={data} options={options} />
}
