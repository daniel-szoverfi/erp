"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { appendDataset } from "@/lib/api"
import { PlusCircle, Loader2 } from "lucide-react"

export function AppendForm({ datasetId }: { datasetId: number }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ added: number; skipped: number } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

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
      setError(err instanceof Error ? err.message : "Append failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="append-file">CSV file (new rows)</Label>
        <Input id="append-file" ref={fileRef} type="file" accept=".csv" required />
        <p className="text-xs text-muted-foreground">
          Must have the same columns as the original. Duplicate dates are skipped.
        </p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {feedback && (
        <p className="text-sm text-emerald-600">
          {feedback.added} row{feedback.added !== 1 ? "s" : ""} added
          {feedback.skipped > 0 && `, ${feedback.skipped} duplicate${feedback.skipped !== 1 ? "s" : ""} skipped`}.
        </p>
      )}
      <Button type="submit" variant="outline" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <PlusCircle className="h-4 w-4 mr-2" />}
        {loading ? "Appending…" : "Append Rows"}
      </Button>
    </form>
  )
}
