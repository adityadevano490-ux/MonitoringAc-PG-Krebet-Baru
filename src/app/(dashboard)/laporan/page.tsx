"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { formatDate, getStatusColor } from "@/lib/utils"
import { FileText, Download, FileSpreadsheet, TrendingUp, BarChart3, Filter, Calendar, Building2 } from "lucide-react"
import { toast } from "sonner"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts"

interface Gedung {
  id: string
  nama: string
}

interface ACData {
  kode: string
  nama: string
  gedung: string
  ruangan: string
  status: string
  teknisi: string
  maintenanceCount: number
  maintenanceLogs: {
    tanggal: string
    jenisPekerjaan: string
    deskripsi: string
    teknisi: string
  }[]
}

interface ChartDataPoint {
  name: string
  merah: number
  kuning: number
  hijau: number
  total: number
}

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4"]

const JENIS_PEKERJAAN_LABELS: Record<string, string> = {
  PEMBERSIHAN: "Pembersihan",
  PENGISIAN_FREON: "Pengisian Freon",
  GANTI_SPAREPART: "Ganti Sparepart",
  INSPEKSI: "Inspeksi",
  PERBAIKAN: "Perbaikan",
  LAINNYA: "Lainnya",
}

function getMonthRange(periode: string): { start: string; end: string } {
  const now = new Date()
  const end = now.toISOString().split("T")[0]
  let start: string

  switch (periode) {
    case "bulan-ini": {
      start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0]
      break
    }
    case "3-bulan": {
      start = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().split("T")[0]
      break
    }
    case "6-bulan": {
      start = new Date(now.getFullYear(), now.getMonth() - 5, 1).toISOString().split("T")[0]
      break
    }
    case "tahun-ini": {
      start = new Date(now.getFullYear(), 0, 1).toISOString().split("T")[0]
      break
    }
    default: {
      start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split("T")[0]
    }
  }

  return { start, end }
}

export default function LaporanPage() {
  const { data: session } = useSession()
  const [activeTab, setActiveTab] = useState("grafik")
  const [loading, setLoading] = useState(false)
  const [exportLoading, setExportLoading] = useState<string | null>(null)

  const [periode, setPeriode] = useState("bulan-ini")
  const [customStartDate, setCustomStartDate] = useState("")
  const [customEndDate, setCustomEndDate] = useState("")
  const [gedungId, setGedungId] = useState("")

  const [gedungList, setGedungList] = useState<Gedung[]>([])
  const [acData, setAcData] = useState<ACData[]>([])

  const [exportStatus, setExportStatus] = useState("")
  const [exportTeknisi, setExportTeknisi] = useState("")

  useEffect(() => {
    fetch("/api/gedung")
      .then((res) => res.json())
      .then(setGedungList)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (activeTab !== "grafik") return
    fetchData()
  }, [periode, customStartDate, customEndDate, gedungId, activeTab])

  const fetchData = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("type", "json")

      if (periode === "custom") {
        if (customStartDate) params.set("startDate", customStartDate)
        if (customEndDate) params.set("endDate", customEndDate)
      } else {
        const { start, end } = getMonthRange(periode)
        params.set("startDate", start)
        params.set("endDate", end)
      }

      if (gedungId) params.set("gedungId", gedungId)

      const res = await fetch(`/api/laporan?${params.toString()}`)
      const data = await res.json()
      if (Array.isArray(data)) {
        setAcData(data)
      }
    } catch {
      toast.error("Gagal memuat data laporan")
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async (type: "pdf" | "excel") => {
    setExportLoading(type)
    try {
      const params = new URLSearchParams()
      params.set("type", type)

      if (periode === "custom") {
        if (customStartDate) params.set("startDate", customStartDate)
        if (customEndDate) params.set("endDate", customEndDate)
      } else {
        const { start, end } = getMonthRange(periode)
        params.set("startDate", start)
        params.set("endDate", end)
      }

      if (gedungId) params.set("gedungId", gedungId)
      if (exportStatus) params.set("status", exportStatus)

      const res = await fetch(`/api/laporan?${params.toString()}`)
      if (!res.ok) throw new Error("Export failed")

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = type === "pdf" ? "laporan-maintenance-ac.pdf" : "laporan-maintenance-ac.xlsx"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
      toast.success(`Berhasil export ${type.toUpperCase()}`)
    } catch {
      toast.error(`Gagal export ${type.toUpperCase()}`)
    } finally {
      setExportLoading(null)
    }
  }

  const getTrenMerahData = (): ChartDataPoint[] => {
    const monthMap: Record<string, ChartDataPoint> = {}
    const now = new Date()
    let months: Date[]
    if (periode === "custom" && customStartDate && customEndDate) {
      months = []
      const start = new Date(customStartDate)
      const end = new Date(customEndDate)
      const cursor = new Date(start.getFullYear(), start.getMonth(), 1)
      while (cursor <= end) {
        months.push(new Date(cursor))
        cursor.setMonth(cursor.getMonth() + 1)
      }
    } else {
      const numMonths = periode === "tahun-ini" ? 12 : periode === "6-bulan" ? 6 : periode === "3-bulan" ? 3 : 1
      months = Array.from({ length: numMonths }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (numMonths - 1) + i, 1)
        return d
      })
    }
    months.forEach((d) => {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      const label = d.toLocaleDateString("id-ID", { month: "short", year: "numeric" })
      monthMap[key] = { name: label, merah: 0, kuning: 0, hijau: 0, total: 0 }
    })
    acData.forEach((ac) => {
      ac.maintenanceLogs.forEach((log) => {
        const d = new Date(log.tanggal)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        if (monthMap[key]) monthMap[key].total += 1
      })
    })
    return Object.values(monthMap)
  }

  const getMaintenancePerMonthData = () => {
    const monthMap: Record<string, { name: string; count: number }> = {}
    acData.forEach((ac) => {
      ac.maintenanceLogs.forEach((log) => {
        const d = new Date(log.tanggal)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        const label = d.toLocaleDateString("id-ID", { month: "short", year: "numeric" })
        if (!monthMap[key]) monthMap[key] = { name: label, count: 0 }
        monthMap[key].count += 1
      })
    })
    return Object.values(monthMap).sort((a, b) => a.name.localeCompare(b.name))
  }

  const getJenisPekerjaanData = () => {
    const countMap: Record<string, number> = {}
    acData.forEach((ac) => {
      ac.maintenanceLogs.forEach((log) => {
        const label = JENIS_PEKERJAAN_LABELS[log.jenisPekerjaan] || log.jenisPekerjaan
        countMap[label] = (countMap[label] || 0) + 1
      })
    })
    return Object.entries(countMap).map(([name, value]) => ({ name, value }))
  }

  const getPerformaTeknisiData = () => {
    const countMap: Record<string, number> = {}
    acData.forEach((ac) => {
      ac.maintenanceLogs.forEach((log) => {
        countMap[log.teknisi] = (countMap[log.teknisi] || 0) + 1
      })
    })
    return Object.entries(countMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
  }

  const totalAC = acData.length
  const totalMaintenance = acData.reduce((sum, ac) => sum + ac.maintenanceCount, 0)
  const merahCount = acData.filter((a) => a.status === "MERAH").length

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Laporan</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Laporan dan export data maintenance AC</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="grafik" className="gap-1.5">
            <TrendingUp className="h-4 w-4" />
            Grafik
          </TabsTrigger>
          <TabsTrigger value="export" className="gap-1.5">
            <Download className="h-4 w-4" />
            Export Data
          </TabsTrigger>
        </TabsList>

        <TabsContent value="grafik" className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5 text-xs">
                    <Calendar className="h-3.5 w-3.5" />
                    Periode
                  </Label>
                  <Select value={periode} onValueChange={setPeriode}>
                    <SelectTrigger className="w-[160px] h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bulan-ini">Bulan Ini</SelectItem>
                      <SelectItem value="3-bulan">3 Bulan</SelectItem>
                      <SelectItem value="6-bulan">6 Bulan</SelectItem>
                      <SelectItem value="tahun-ini">Tahun Ini</SelectItem>
                      <SelectItem value="custom">Kustom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {periode === "custom" && (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tanggal Mulai</Label>
                      <Input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="h-9 text-sm w-[170px] dark:[color-scheme:dark]" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tanggal Akhir</Label>
                      <Input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="h-9 text-sm w-[170px] dark:[color-scheme:dark]" />
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5 text-xs">
                    <Building2 className="h-3.5 w-3.5" />
                    Gedung
                  </Label>
                  <Select value={gedungId} onValueChange={setGedungId}>
                    <SelectTrigger className="w-[180px] h-9 text-sm">
                      <SelectValue placeholder="Semua Gedung" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Gedung</SelectItem>
                      {gedungList.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button variant="outline" size="sm" onClick={fetchData} className="h-9 gap-1.5" disabled={loading}>
                  <Filter className="h-4 w-4" />
                  Terapkan
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 mt-4">
                <Card className="border-l-4 border-l-blue-500">
                  <CardContent className="p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total AC</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{totalAC}</p>
                  </CardContent>
                </Card>
                <Card className="border-l-4 border-l-green-500">
                  <CardContent className="p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total Maintenance</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{totalMaintenance}</p>
                  </CardContent>
                </Card>
                <Card className="border-l-4 border-l-red-500">
                  <CardContent className="p-4">
                    <p className="text-xs text-gray-500 dark:text-gray-400">AC Merah</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{merahCount}</p>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>

          {loading ? (
            <div className="grid grid-cols-2 gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardHeader><Skeleton className="h-5 w-48" /></CardHeader>
                  <CardContent><Skeleton className="h-[300px] w-full" /></CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-blue-500" />
                    Tren Kunjungan Maintenance per Bulan
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={getTrenMerahData()}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} className="text-gray-500" />
                      <YAxis tick={{ fontSize: 11 }} className="text-gray-500" allowDecimals={false} />
                      <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb", background: "var(--tooltip-bg, #fff)" }} />
                      <Line type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} name="Total Kunjungan" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-green-500" />
                    Total Maintenance per Bulan
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={getMaintenancePerMonthData()}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} className="text-gray-500" />
                      <YAxis tick={{ fontSize: 11 }} className="text-gray-500" allowDecimals={false} />
                      <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                      <Bar dataKey="count" fill="#22c55e" radius={[4, 4, 0, 0]} name="Jumlah Maintenance" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-purple-500" />
                    Distribusi Jenis Pekerjaan
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={getJenisPekerjaanData()} cx="50%" cy="50%" outerRadius={100} fill="#8884d8" dataKey="value" label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}>
                        {getJenisPekerjaanData().map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-amber-500" />
                    Performa Teknisi (Top 10)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={getPerformaTeknisiData()} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                      <XAxis type="number" tick={{ fontSize: 11 }} className="text-gray-500" allowDecimals={false} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} className="text-gray-500" width={100} />
                      <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid #e5e7eb" }} />
                      <Bar dataKey="value" fill="#f59e0b" radius={[0, 4, 4, 0]} name="Jumlah Maintenance" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="export" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filter Export
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Periode</Label>
                  <Select value={periode} onValueChange={setPeriode}>
                    <SelectTrigger className="w-[160px] h-9 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bulan-ini">Bulan Ini</SelectItem>
                      <SelectItem value="3-bulan">3 Bulan</SelectItem>
                      <SelectItem value="6-bulan">6 Bulan</SelectItem>
                      <SelectItem value="tahun-ini">Tahun Ini</SelectItem>
                      <SelectItem value="custom">Kustom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {periode === "custom" && (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tanggal Mulai</Label>
                      <Input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="h-9 text-sm w-[170px] dark:[color-scheme:dark]" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tanggal Akhir</Label>
                      <Input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="h-9 text-sm w-[170px] dark:[color-scheme:dark]" />
                    </div>
                  </>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Gedung</Label>
                  <Select value={gedungId} onValueChange={setGedungId}>
                    <SelectTrigger className="w-[180px] h-9 text-sm">
                      <SelectValue placeholder="Semua Gedung" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Gedung</SelectItem>
                      {gedungList.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Status</Label>
                  <Select value={exportStatus} onValueChange={setExportStatus}>
                    <SelectTrigger className="w-[140px] h-9 text-sm">
                      <SelectValue placeholder="Semua Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      <SelectItem value="MERAH">Merah</SelectItem>
                      <SelectItem value="KUNING">Kuning</SelectItem>
                      <SelectItem value="HIJAU">Hijau</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 gap-6">
            <Card className="hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer" onClick={() => handleExport("pdf")}>
              <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="p-4 rounded-full bg-red-100 dark:bg-red-900/30">
                  <FileText className="h-10 w-10 text-red-500" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Export PDF</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Laporan PDF bulanan untuk atasan/manajemen</p>
                </div>
                <Button disabled={exportLoading === "pdf"} className="gap-2">
                  {exportLoading === "pdf" ? "Mengexport..." : <><Download className="h-4 w-4" /> Export PDF</>}
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-green-300 dark:hover:border-green-700 transition-colors cursor-pointer" onClick={() => handleExport("excel")}>
              <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
                <div className="p-4 rounded-full bg-green-100 dark:bg-green-900/30">
                  <FileSpreadsheet className="h-10 w-10 text-green-500" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Export Excel</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Data mentah maintenance untuk analisis</p>
                </div>
                <Button disabled={exportLoading === "excel"} variant="outline" className="gap-2">
                  {exportLoading === "excel" ? "Mengexport..." : <><Download className="h-4 w-4" /> Export Excel</>}
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pratinjau Data</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-4 gap-4">
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{acData.length}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Unit AC</p>
                </div>
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{acData.reduce((s, a) => s + a.maintenanceCount, 0)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Log Maintenance</p>
                </div>
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{acData.filter((a) => a.status === "MERAH").length}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">AC Merah</p>
                </div>
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 text-center">
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{new Set(acData.map((a) => a.gedung)).size}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Gedung</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
