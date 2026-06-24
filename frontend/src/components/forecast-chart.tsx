"use client"

import { useRef } from "react"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartData,
  type ChartOptions,
} from "chart.js"
import { Line } from "react-chartjs-2"
import { format, parseISO } from "date-fns"
import type { PredictionPoint } from "@/lib/types"

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

export function ForecastChart({ predictions }: { predictions: PredictionPoint[] }) {
  const chartRef = useRef<ChartJS<"line"> | null>(null)

  const labels = predictions.map((p) => format(parseISO(p.date), "MMM d"))
  const predictedData = predictions.map((p) => p.predicted)
  const actualData = predictions.map((p) => p.actual)

  const getGradient = (ctx: CanvasRenderingContext2D, chartArea: { top: number; bottom: number }, color: "blue" | "emerald") => {
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom)
    if (color === "blue") {
      gradient.addColorStop(0, "rgba(37, 99, 235, 0.15)")
      gradient.addColorStop(1, "rgba(37, 99, 235, 0)")
    } else {
      gradient.addColorStop(0, "rgba(5, 150, 105, 0.12)")
      gradient.addColorStop(1, "rgba(5, 150, 105, 0)")
    }
    return gradient
  }

  const data: ChartData<"line"> = {
    labels,
    datasets: [
      {
        label: "Predicted",
        data: predictedData,
        borderColor: "rgb(37, 99, 235)",
        backgroundColor: (context) => {
          const chart = context.chart
          const { ctx, chartArea } = chart
          if (!chartArea) return "rgba(37, 99, 235, 0.08)"
          return getGradient(ctx, chartArea, "blue")
        },
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: "rgb(37, 99, 235)",
        tension: 0.3,
        fill: true,
      },
      {
        label: "Actual",
        data: actualData,
        borderColor: "rgb(5, 150, 105)",
        backgroundColor: (context) => {
          const chart = context.chart
          const { ctx, chartArea } = chart
          if (!chartArea) return "rgba(5, 150, 105, 0.06)"
          return getGradient(ctx, chartArea, "emerald")
        },
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: "rgb(5, 150, 105)",
        tension: 0.3,
        fill: true,
        spanGaps: false,
      },
    ],
  }

  const options: ChartOptions<"line"> = {
    responsive: true,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top",
        labels: {
          color: "#6B7280",
          usePointStyle: true,
          pointStyleWidth: 12,
          padding: 20,
          font: { size: 12 },
        },
      },
      title: {
        display: false,
      },
      tooltip: {
        backgroundColor: "#FFFFFF",
        titleColor: "#111827",
        bodyColor: "#6B7280",
        borderColor: "#E5E7EB",
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12,
        boxPadding: 6,
        usePointStyle: true,
        callbacks: {
          label: (context) => {
            const val = context.parsed.y
            if (val === null || val === undefined) return ""
            return ` ${context.dataset.label}: ${val.toFixed(1)}`
          },
        },
      },
    },
    scales: {
      x: {
        ticks: {
          maxTicksLimit: 12,
          maxRotation: 0,
          color: "#9CA3AF",
          font: { size: 11 },
        },
        grid: {
          color: "#F3F4F6",
        },
        border: {
          color: "#E5E7EB",
        },
      },
      y: {
        title: {
          display: true,
          text: "Sales Volume",
          color: "#9CA3AF",
          font: { size: 11 },
        },
        ticks: {
          color: "#9CA3AF",
          font: { size: 11 },
        },
        grid: {
          color: "#F3F4F6",
        },
        border: {
          color: "#E5E7EB",
        },
      },
    },
  }

  return (
    <div className="relative">
      <Line ref={chartRef} data={data} options={options} />
    </div>
  )
}
