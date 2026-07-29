"use client"

import { useState, useEffect, useMemo } from "react"
import { useSession } from "next-auth/react"
import { DataTable, Column } from "@/components/dashboard/data-table"
import { StatusBadge } from "@/components/ac/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDate, getJadwalStatusColor, getStatusColor } from "@/lib/utils"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, CheckCircle, XCircle, RefreshCw, Clock, AlertCircle, Filter } from "lucide-react"
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, isToday, addMonths, subMonths, parseISO } from "date-fns"
import { id } from "date-fns/locale/id"
import { toast } from "sonner"

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface AC {
  id: string
  kode: string
  nama: string
  ruangan: string
  status: string
  gedung?: { nama: string }
}

interface Jadwal {
  id: string
  acId: string
  tanggalRencana: string
  status: "TERJADWAL" | "SELESAI" | "DILEWATI" | "DIRESCHEDULE"
  catatan: string | null
  ac: { id: string; kode: string; nama: string; ruangan: string; status: string }
  technician: { id: string; name: string } | null
}

const DAY_NAMES = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]

export default function JadwalPage() {
  const { data: session } = useSession()
  const userRole = session?.user?.role

  const [jadwalList, setJadwalList] = useState<Jadwal[]>([])
  const [loading, setLoading] = useState(true)
  const [acList, setAcList] = useState<AC[]>([])
  const [technicians, setTechnicians] = useState<User[]>([])

  const [currentMonth, setCurrentMonth] = useState(startOfMonth(new Date()))
  const [filterStatus, setFilterStatus] = useState<string>("ALL")

  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [daySchedules, setDaySchedules] = useState<Jadwal[]>([])

  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [addForm, setAddForm] = useState({ acId: "", tanggalRencana: "", technicianId: "", catatan: "" })
  const [adding, setAdding] = useState(false)

  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false)
  const [rescheduleId, setRescheduleId] = useState("")
  const [rescheduleDate, setRescheduleDate] = useState("")

  const fetchJadwal = async () => {
    setLoading(true)
    try {
      const startStr = format(startOfMonth(currentMonth), "yyyy-MM-dd")
      const endStr = format(endOfMonth(currentMonth), "yyyy-MM-dd")
      const params = new URLSearchParams({ startDate: startStr, endDate: endStr })
      if (filterStatus !== "ALL") params.set("status", filterStatus)

      const res = await fetch(`/api/jadwal?${params.toString()}`)
      if (!res.ok) throw new Error("Gagal memuat data")
      setJadwalList(await res.json())
    } catch {
      toast.error("Gagal memuat data jadwal")
    } finally {
      setLoading(false)
    }
  }

  const fetchAcList = async () => {
    try {
      const res = await fetch("/api/ac?limit=100")
      if (!res.ok) throw new Error("Gagal")
      const json = await res.json()
      setAcList(json.data || [])
    } catch {
      //
    }
  }

  const fetchTechnicians = async () => {
    try {
      const res = await fetch("/api/users?role=TEKNISI")
      if (!res.ok) {
        const resAdmin = await fetch("/api/users")
        if (resAdmin.ok) {
          const all = await resAdmin.json()
          setTechnicians(all.filter((u: User) => u.role === "TEKNISI" || u.role === "ADMIN"))
        }
        return
      }
      setTechnicians(await res.json())
    } catch {
      //
    }
  }

  useEffect(() => {
    fetchJadwal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentMonth, filterStatus])

  useEffect(() => {
    fetchAcList()
    fetchTechnicians()
  }, [])

  const stats = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const monthJadwal = jadwalList.filter((j) => {
      const d = parseISO(j.tanggalRencana)
      return d >= monthStart && d <= monthEnd
    })
    return {
      total: monthJadwal.length,
      selesai: monthJadwal.filter((j) => j.status === "SELESAI").length,
      terjadwal: monthJadwal.filter((j) => j.status === "TERJADWAL").length,
      dilewati: monthJadwal.filter((j) => j.status === "DILEWATI").length,
    }
  }, [jadwalList, currentMonth])

  const monthDays = useMemo(() => {
    const start = startOfMonth(currentMonth)
    const end = endOfMonth(currentMonth)
    return eachDayOfInterval({ start, end })
  }, [currentMonth])

  const startDayOfWeek = (startOfMonth(currentMonth).getDay() + 6) % 7

  const getSchedulesForDay = (day: Date): Jadwal[] => {
    return jadwalList.filter((j) => {
      const d = parseISO(j.tanggalRencana)
      return isSameDay(d, day)
    })
  }

  const handleDayClick = (day: Date) => {
    setSelectedDay(day)
    setDaySchedules(getSchedulesForDay(day))
  }

  const handleStatusChange = async (scheduleId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/jadwal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: scheduleId, status: newStatus }),
      })
      if (!res.ok) throw new Error("Gagal mengubah status")
      toast.success("Status berhasil diperbarui")
      fetchJadwal()
      if (selectedDay) setDaySchedules(getSchedulesForDay(selectedDay))
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan")
    }
  }

  const handleReschedule = async () => {
    if (!rescheduleId || !rescheduleDate) {
      toast.error("Pilih tanggal baru")
      return
    }
    try {
      const res = await fetch("/api/jadwal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rescheduleId, tanggalRencana: rescheduleDate }),
      })
      if (!res.ok) throw new Error("Gagal reschedule")
      toast.success("Jadwal berhasil direschedule")
      setRescheduleDialogOpen(false)
      fetchJadwal()
      if (selectedDay) setDaySchedules(getSchedulesForDay(selectedDay))
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan")
    }
  }

  const handleAddJadwal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!addForm.acId || !addForm.tanggalRencana) {
      toast.error("Silakan isi AC dan Tanggal")
      return
    }
    setAdding(true)
    try {
      const res = await fetch("/api/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(addForm),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menyimpan")
      }
      toast.success("Jadwal berhasil ditambahkan")
      setAddDialogOpen(false)
      setAddForm({ acId: "", tanggalRencana: "", technicianId: "", catatan: "" })
      fetchJadwal()
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan")
    } finally {
      setAdding(false)
    }
  }

  const upcomingSchedules = useMemo(() => {
    const today = format(new Date(), "yyyy-MM-dd")
    return jadwalList
      .filter((j) => j.tanggalRencana >= today && (filterStatus === "ALL" || j.status === filterStatus))
      .sort((a, b) => a.tanggalRencana.localeCompare(b.tanggalRencana))
  }, [jadwalList, filterStatus])

  const calendarColumns: Column<Jadwal>[] = [
    {
      key: "tanggalRencana",
      header: "Tanggal",
      sortable: true,
      render: (item) => <span className="font-medium text-gray-700 dark:text-gray-300">{formatDate(item.tanggalRencana)}</span>,
    },
    { key: "ac", header: "AC", render: (item) => <span className="font-medium">{item.ac?.kode || "-"}</span> },
    { key: "technician", header: "Teknisi", render: (item) => <span className="text-gray-600 dark:text-gray-400">{item.technician?.name || "-"}</span> },
    {
      key: "status",
      header: "Status",
      render: (item) => <Badge className={getJadwalStatusColor(item.status)} variant="secondary">{item.status === "TERJADWAL" ? "Terjadwal" : item.status === "SELESAI" ? "Selesai" : item.status === "DILEWATI" ? "Dilewati" : "Direschedule"}</Badge>,
    },
    {
      key: "aksi",
      header: "Aksi",
      render: (item) => (
        <div className="flex items-center gap-1">
          {item.status === "TERJADWAL" && (
            <>
              <Button size="sm" variant="outline" className="h-7 px-2 text-green-600 border-green-200 hover:bg-green-50 dark:border-green-800 dark:hover:bg-green-900/20" title="Tandai Selesai" onClick={(e) => { e.stopPropagation(); handleStatusChange(item.id, "SELESAI") }}>
                <CheckCircle className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" className="h-7 px-2 text-blue-600 border-blue-200 hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-900/20" title="Reschedule" onClick={(e) => { e.stopPropagation(); setRescheduleId(item.id); setRescheduleDate(format(parseISO(item.tanggalRencana), "yyyy-MM-dd")); setRescheduleDialogOpen(true) }}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
              <Button size="sm" variant="outline" className="h-7 px-2 text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20" title="Lewati" onClick={(e) => { e.stopPropagation(); handleStatusChange(item.id, "DILEWATI") }}>
                <XCircle className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Kalender Jadwal Maintenance</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Pantau dan kelola jadwal perawatan AC</p>
        </div>
        {userRole === "ADMIN" && (
          <Button className="gap-2" onClick={() => setAddDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            Tambah Jadwal
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Total Bulan Ini</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stats.total}</p>
              </div>
              <CalendarIcon className="h-8 w-8 text-blue-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Selesai</p>
                <p className="text-2xl font-bold text-green-600">{stats.selesai}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Terjadwal</p>
                <p className="text-2xl font-bold text-amber-600">{stats.terjadwal}</p>
              </div>
              <Clock className="h-8 w-8 text-amber-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Dilewati</p>
                <p className="text-2xl font-bold text-red-600">{stats.dilewati}</p>
              </div>
              <AlertCircle className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" onClick={() => setCurrentMonth((m) => subMonths(m, 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 min-w-[200px] text-center">
                {format(currentMonth, "MMMM yyyy", { locale: id })}
              </h2>
              <Button variant="outline" size="icon" onClick={() => setCurrentMonth((m) => addMonths(m, 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCurrentMonth(startOfMonth(new Date()))} className="text-blue-600">
                Hari Ini
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-400" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="TERJADWAL">Terjadwal</SelectItem>
                  <SelectItem value="SELESAI">Selesai</SelectItem>
                  <SelectItem value="DILEWATI">Dilewati</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
            {DAY_NAMES.map((day) => (
              <div key={day} className="p-2 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                {day}
              </div>
            ))}

            {Array.from({ length: startDayOfWeek }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[100px] p-1.5 border-b border-r border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/20" />
            ))}

            {monthDays.map((day) => {
              const schedules = getSchedulesForDay(day)
              const visibleSchedules = schedules.slice(0, 3)
              const overflow = schedules.length - 3
              const isDayToday = isToday(day)

              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[100px] p-1.5 border-b border-r border-gray-100 dark:border-gray-800 cursor-pointer transition-colors hover:bg-blue-50/50 dark:hover:bg-blue-900/10 ${!isSameMonth(day, currentMonth) ? "opacity-30" : ""}`}
                  onClick={() => handleDayClick(day)}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${isDayToday ? "bg-blue-600 text-white" : "text-gray-700 dark:text-gray-300"}`}>
                      {format(day, "d")}
                    </span>
                    {schedules.length > 0 && (
                      <span className="text-[10px] text-gray-400">{schedules.length}</span>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {visibleSchedules.map((s) => {
                      const dotColor = s.ac?.status === "MERAH" ? "bg-red-500" : s.ac?.status === "KUNING" ? "bg-yellow-500" : "bg-green-500"
                      return (
                        <div
                          key={s.id}
                          className={`flex items-center gap-1 px-1 py-0.5 rounded text-[10px] truncate ${
                            s.status === "SELESAI" ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" :
                            s.status === "DILEWATI" ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" :
                            s.status === "DIRESCHEDULE" ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300" :
                            "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
                          }`}
                          title={`${s.ac?.kode} - ${s.status}`}
                        >
                          <span className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} />
                          {s.ac?.kode}
                        </div>
                      )
                    })}
                    {overflow > 0 && (
                      <p className="text-[10px] text-gray-400 pl-1">+{overflow} lainnya</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600" />
            Jadwal Mendatang
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={calendarColumns}
            data={upcomingSchedules}
            isLoading={loading}
            emptyMessage="Tidak ada jadwal mendatang"
            pageSize={10}
          />
        </CardContent>
      </Card>

      <Dialog open={!!selectedDay} onOpenChange={(open) => { if (!open) setSelectedDay(null) }}>
        <DialogContent className="max-w-[500px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-blue-600" />
              {selectedDay && format(selectedDay, "EEEE, dd MMMM yyyy", { locale: id })}
            </DialogTitle>
          </DialogHeader>
          {daySchedules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-400">
              <CalendarIcon className="h-10 w-10 mb-2 opacity-50" />
              <p className="text-sm">Tidak ada jadwal untuk hari ini</p>
            </div>
          ) : (
            <div className="space-y-3">
              {daySchedules.map((s) => (
                <div key={s.id} className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <div className={`mt-0.5 h-2.5 w-2.5 rounded-full shrink-0 ${s.ac?.status === "MERAH" ? "bg-red-500" : s.ac?.status === "KUNING" ? "bg-yellow-500" : "bg-green-500"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900 dark:text-gray-100 cursor-pointer hover:text-blue-600" onClick={() => window.location.href = `/ac/${s.acId}`}>{s.ac?.kode}</span>
                      <Badge className={getJadwalStatusColor(s.status)} variant="secondary">
                        {s.status === "TERJADWAL" ? "Terjadwal" : s.status === "SELESAI" ? "Selesai" : s.status === "DILEWATI" ? "Dilewati" : "Direschedule"}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{s.ac?.ruangan}</p>
                    {s.technician && <p className="text-xs text-gray-500 mt-0.5">Teknisi: {s.technician.name}</p>}
                    {s.catatan && <p className="text-xs text-gray-500 mt-0.5 italic">{s.catatan}</p>}
                  </div>
                  {s.status === "TERJADWAL" && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" variant="outline" className="h-7 px-2 text-green-600" title="Tandai Selesai" onClick={() => handleStatusChange(s.id, "SELESAI")}>
                        <CheckCircle className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-red-600" title="Lewati" onClick={() => handleStatusChange(s.id, "DILEWATI")}>
                        <XCircle className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={addDialogOpen} onOpenChange={(open) => { setAddDialogOpen(open); if (!open) setAddForm({ acId: "", tanggalRencana: "", technicianId: "", catatan: "" }) }}>
        <DialogContent className="max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-blue-600" />
              Tambah Jadwal Baru
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddJadwal} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="jadwalAcId">AC <span className="text-red-500">*</span></Label>
              <Select value={addForm.acId} onValueChange={(v) => setAddForm({ ...addForm, acId: v })}>
                <SelectTrigger id="jadwalAcId">
                  <SelectValue placeholder="Pilih AC..." />
                </SelectTrigger>
                <SelectContent>
                  {acList.map((ac) => (
                    <SelectItem key={ac.id} value={ac.id}>
                      <span className="flex items-center gap-2">
                        <span className={`inline-block h-1.5 w-1.5 rounded-full ${getStatusColor(ac.status).dot}`} />
                        {ac.kode} - {ac.ruangan}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tanggalRencana">Tanggal <span className="text-red-500">*</span></Label>
              <Input id="tanggalRencana" type="date" value={addForm.tanggalRencana} onChange={(e) => setAddForm({ ...addForm, tanggalRencana: e.target.value })} className="dark:[color-scheme:dark]" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="jadwalTechnician">Teknisi</Label>
              <Select value={addForm.technicianId} onValueChange={(v) => setAddForm({ ...addForm, technicianId: v })}>
                <SelectTrigger id="jadwalTechnician">
                  <SelectValue placeholder="Pilih teknisi..." />
                </SelectTrigger>
                <SelectContent>
                  {technicians.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name} ({t.role})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="catatan">Catatan</Label>
              <Input id="catatan" placeholder="Catatan tambahan..." value={addForm.catatan} onChange={(e) => setAddForm({ ...addForm, catatan: e.target.value })} />
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setAddDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={adding}>{adding ? "Menyimpan..." : "Simpan Jadwal"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={rescheduleDialogOpen} onOpenChange={setRescheduleDialogOpen}>
        <DialogContent className="max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-blue-600" />
              Reschedule Jadwal
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label htmlFor="rescheduleDate">Tanggal Baru</Label>
              <Input id="rescheduleDate" type="date" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)} className="dark:[color-scheme:dark]" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRescheduleDialogOpen(false)}>Batal</Button>
            <Button onClick={handleReschedule}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
