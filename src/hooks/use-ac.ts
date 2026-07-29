"use client"

import { useState, useEffect, useCallback } from "react"
import { useRealtimeStore } from "@/stores/realtime-store"

interface ACFilters {
  search?: string
  status?: string
  gedungId?: string
  page?: number
  limit?: number
}

export function useACList(filters: ACFilters = {}) {
  const [data, setData] = useState<{ data: any[]; total: number; totalPages: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const updateCount = useRealtimeStore(s => s.updateCount)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (filters.search) params.set("search", filters.search)
      if (filters.status && filters.status !== "ALL") params.set("status", filters.status)
      if (filters.gedungId) params.set("gedungId", filters.gedungId)
      if (filters.page) params.set("page", String(filters.page))
      if (filters.limit) params.set("limit", String(filters.limit))

      const res = await fetch(`/api/ac?${params.toString()}`)
      if (res.ok) setData(await res.json())
    } catch (err) {
      console.error("Failed to fetch AC list:", err)
    } finally {
      setLoading(false)
    }
  }, [filters.search, filters.status, filters.gedungId, filters.page, filters.limit])

  useEffect(() => { fetchData() }, [fetchData, updateCount])

  return { acList: data?.data || [], total: data?.total || 0, totalPages: data?.totalPages || 0, loading, refetch: fetchData }
}

export function useACDetail(id: string) {
  const [ac, setAC] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  const fetchDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/ac/${id}`)
      if (res.ok) setAC(await res.json())
    } catch (err) {
      console.error("Failed to fetch AC detail:", err)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchDetail() }, [fetchDetail])

  return { ac, loading, refetch: fetchDetail }
}
