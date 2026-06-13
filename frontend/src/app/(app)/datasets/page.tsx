import { getDatasets } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { UploadForm } from "@/components/upload-form"
import { Separator } from "@/components/ui/separator"
import Link from "next/link"

export default async function DatasetsPage() {
  let datasets
  try {
    datasets = await getDatasets()
  } catch {
    datasets = []
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Datasets</h1>
        <p className="text-sm text-slate-500 mt-1">Upload and manage your time series CSV files</p>
      </div>

      {/* Upload */}
      <Card>
        <CardHeader>
          <CardTitle>Upload New Dataset</CardTitle>
        </CardHeader>
        <CardContent>
          <UploadForm />
        </CardContent>
      </Card>

      <Separator />

      {/* List */}
      <Card>
        <CardHeader>
          <CardTitle>Your Datasets</CardTitle>
        </CardHeader>
        <CardContent>
          {datasets.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No datasets yet. Upload one above.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Rows</TableHead>
                  <TableHead>Columns</TableHead>
                  <TableHead>Uploaded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {datasets.map((ds) => (
                  <TableRow key={ds.id}>
                    <TableCell>
                      <Link href={`/datasets/${ds.id}`} className="font-medium text-indigo-600 hover:underline">
                        {ds.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-slate-600">{ds.row_count.toLocaleString()}</TableCell>
                    <TableCell className="text-slate-600">{ds.columns.length}</TableCell>
                    <TableCell className="text-slate-400 text-xs">
                      {new Date(ds.uploaded_at).toLocaleDateString()}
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
