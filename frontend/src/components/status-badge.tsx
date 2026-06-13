import { Badge } from "@/components/ui/badge"
import type { ForecastStatus } from "@/lib/types"

const statusConfig: Record<ForecastStatus, { label: string; variant: "success" | "warning" | "error" | "muted" }> = {
  done: { label: "Done", variant: "success" },
  running: { label: "Running", variant: "warning" },
  failed: { label: "Failed", variant: "error" },
  pending: { label: "Pending", variant: "muted" },
}

export function StatusBadge({ status }: { status: ForecastStatus }) {
  const { label, variant } = statusConfig[status] ?? { label: status, variant: "muted" }
  return <Badge variant={variant}>{label}</Badge>
}
