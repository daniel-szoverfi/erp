import { getDataset } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { AppendForm } from "@/components/append-form"
import { DeleteDatasetButton } from "@/components/delete-dataset-button"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default async function DatasetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { dataset, rows } = await getDataset(Number(id))

  const columns = dataset.columns

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <Link href="/datasets" className="text-slate-400 hover:text-slate-600 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{dataset.name}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {dataset.row_count.toLocaleString()} rows · uploaded {new Date(dataset.uploaded_at).toLocaleDateString()}
          </p>
        </div>
      </div>

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle>Columns</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {columns.map((col) => (
            <Badge key={col} variant="secondary">{col}</Badge>
          ))}
        </CardContent>
      </Card>

      {/* Row preview */}
      <Card>
        <CardHeader>
          <CardTitle>Preview (first 50 rows)</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col) => (
                  <TableHead key={col}>{col}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, i) => (
                <TableRow key={i}>
                  {columns.map((col) => (
                    <TableCell key={col} className="text-xs text-slate-600 whitespace-nowrap">
                      {row[col] !== null && row[col] !== undefined ? String(row[col]) : "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Separator />

      {/* Append */}
      <Card>
        <CardHeader>
          <CardTitle>Append New Data</CardTitle>
        </CardHeader>
        <CardContent>
          <AppendForm datasetId={dataset.id} />
        </CardContent>
      </Card>

      {/* Delete */}
      <Card className="border-destructive/20">
        <CardHeader>
          <CardTitle className="text-destructive">Danger Zone</CardTitle>
        </CardHeader>
        <CardContent>
          <DeleteDatasetButton datasetId={dataset.id} datasetName={dataset.name} />
        </CardContent>
      </Card>
    </div>
  )
}
