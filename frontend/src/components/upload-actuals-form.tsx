"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { appendDataset } from "@/lib/api"
import { Upload, Loader2, CheckCircle2, TrendingUp } from "lucide-react"

interface UploadActualsFormProps {
  datasetId: number
  totalDays: number
  actualsCount: number
}

export function UploadActualsForm({ datasetId, totalDays, actualsCount }: UploadActualsFormProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ added: number; skipped: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const pct = totalDays > 0 ? Math.round((actualsCount / totalDays) * 100) : 0
  const allFilled = actualsCount >= totalDays

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setLoading(true)
    setError(null)
    setFeedback(null)
    try {
      const result = await appendDataset(datasetId, file)
      setFeedback({ added: result.rows_added, skipped: result.rows_skipped })
      router.refresh()
      if (fileRef.current) fileRef.current.value = ""
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-emerald-600" />
          <CardTitle className="text-base text-gray-900">Upload Actuals</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Real data collected</span>
            <span className={allFilled ? "text-emerald-600 font-medium" : "text-gray-600"}>
              {actualsCount} / {totalDays} days {allFilled && "✓"}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {allFilled ? (
          <div className="flex items-center gap-2 text-sm text-emerald-600 py-1">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            All forecast days have actual data — comparison complete.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="actuals-file">CSV with actual sales data</Label>
              <Input id="actuals-file" ref={fileRef} type="file" accept=".csv" required />
              <p className="text-xs text-gray-400">
                Must include Date and Sales_Volume columns. Existing rows are preserved.
              </p>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {feedback && (
              <p className="text-sm text-emerald-600">
                {feedback.added} row{feedback.added !== 1 ? "s" : ""} added
                {feedback.skipped > 0 && `, ${feedback.skipped} duplicate${feedback.skipped !== 1 ? "s" : ""} skipped`}.
              </p>
            )}
            <Button type="submit" variant="outline" disabled={loading} size="sm">
              {loading ? (
                <><Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />Uploading…</>
              ) : (
                <><Upload className="h-3.5 w-3.5 mr-2" />Upload Actuals</>
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
