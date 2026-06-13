"use client"

import { useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { uploadDataset } from "@/lib/api"
import { Upload, Loader2 } from "lucide-react"

export function UploadForm() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) return

    setLoading(true)
    setError(null)
    try {
      const dataset = await uploadDataset(file, nameRef.current?.value || undefined)
      router.push(`/datasets/${dataset.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="name">Dataset name (optional)</Label>
        <Input id="name" ref={nameRef} placeholder="e.g. Flower Market 2024" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="file">CSV file</Label>
        <Input id="file" ref={fileRef} type="file" accept=".csv" required />
        <p className="text-xs text-muted-foreground">Must contain Date and Sales_Volume columns, ≥100 rows.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
        {loading ? "Uploading…" : "Upload Dataset"}
      </Button>
    </form>
  )
}
