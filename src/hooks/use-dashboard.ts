"use client"

import { useState, useEffect, useCallback } from "react"
import { useRealtimeStore } from "@/stores/realtime-store"

interface DashboardStats {
  totalAC: number
  merahCount: number
  kuningCount: number
  hijauCount: number
  maintenanceThisWeek: number
  recentMaintenance: any[]
  acByGedung: any[]
}

export function useDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const updateCount = useRealtimeStore(s => s.updateCount)

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard")
      if (res.ok) {
        const data = await res.json()
        setStats(data)
      }
    } catch (err) {
      console.error("Failed to fetch dashboard stats:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchStats() }, [fetchStats, updateCount])

  useEffect(() => {
    const interval = setInterval(fetchStats, 30000)
    return () => clearInterval(interval)
  }, [fetchStats])

  return { stats, loading, refetch: fetchStats }
}
