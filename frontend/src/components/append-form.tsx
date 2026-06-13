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
  const [success, setSuccess] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setLoading(true)
    setError(null)
    setSuccess(null)
    try {
      const updated = await appendDataset(datasetId, file)
      setSuccess(`Dataset updated — now ${updated.row_count} rows.`)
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
      {error && <p className="text-sm text-destructive">{error}</p>}
      {success && <p className="text-sm text-green-600">{success}</p>}
      <Button type="submit" variant="outline" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <PlusCircle className="h-4 w-4 mr-2" />}
        {loading ? "Appending…" : "Append Rows"}
      </Button>
    </form>
  )
}
