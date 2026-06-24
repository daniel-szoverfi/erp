"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import type { ForecastStatus } from "@/lib/types"

export function ForecastPoller({ status }: { status: ForecastStatus }) {
  const router = useRouter()

  useEffect(() => {
    if (status !== "pending" && status !== "running") return
    const id = setInterval(() => router.refresh(), 3000)
    return () => clearInterval(id)
  }, [status, router])

  return null
}
