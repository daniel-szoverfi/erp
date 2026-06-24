"use client"

import { Button } from "@/components/ui/button"
import { Download } from "lucide-react"
import type { PredictionPoint } from "@/lib/types"

interface DownloadCsvButtonProps {
  predictions: PredictionPoint[]
  filename: string
}

export function DownloadCsvButton({ predictions, filename }: DownloadCsvButtonProps) {
  function handleDownload() {
    const header = "date,predicted,actual"
    const rows = predictions.map(
      (p) => `${p.date},${p.predicted.toFixed(4)},${p.actual !== null ? p.actual.toFixed(4) : ""}`
    )
    const csv = [header, ...rows].join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Button variant="outline" size="sm" onClick={handleDownload}>
      <Download className="h-4 w-4 mr-2" />
      Download CSV
    </Button>
  )
}
