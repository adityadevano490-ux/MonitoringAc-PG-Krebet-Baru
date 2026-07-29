"use client"

import { useState, useCallback, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { format } from "date-fns"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Legend,
} from "recharts"
import {
  ArrowLeft,
  Edit,
  Wrench,
  Calendar,
  RefreshCw,
  Clock,
  MapPin,
  Cpu,
  Building2,
  User as UserIcon,
  History,
  FileText,
  Camera,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  ChevronDown,
} from "lucide-react"
import { useACDetail } from "@/hooks/use-ac"
import { StatusBadge } from "@/components/ac/status-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { getStatusColor, formatDate, getJenisPekerjaanLabel } from "@/lib/utils"

type StatusOption = "MERAH" | "KUNING" | "HIJAU"

const statusOptions: { value: StatusOption; label: string }[] = [
  { value: "MERAH", label: "Merah" },
  { value: "KUNING", label: "Kuning" },
  { value: "HIJAU", label: "Hijau" },
]

const getJadwalStatusClass = (status: string) => {
  switch (status) {
    case "TERJADWAL":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
    case "SELESAI":
      return "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
    case "DILEWATI":
      return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
    case "DIRESCHEDULE":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300"
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
  }
}

export default function ACDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { data: session } = useSession()
  const id = params.id as string
  const { ac, loading, refetch } = useACDetail(id)

  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [jadwalDialogOpen, setJadwalDialogOpen] = useState(false)
  const [selectedStatus, setSelectedStatus] = useState<StatusOption>("HIJAU")
  const [statusReason, setStatusReason] = useState("")
  const [updatingStatus, setUpdatingStatus] = useState(false)

  const [selectedTechId, setSelectedTechId] = useState("")
  const [plannedDate, setPlannedDate] = useState("")
  const [jadwalNotes, setJadwalNotes] = useState("")
  const [creatingJadwal, setCreatingJadwal] = useState(false)

  const [teknisiList, setTeknisiList] = useState<any[]>([])
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set())

  useEffect(() => {
    fetch("/api/users?role=TEKNISI")
      .then((res) => res.json())
      .then((data) => setTeknisiList(data.data || data))
      .catch(() => {})
  }, [])

  const handleUpdateStatus = useCallback(async () => {
    setUpdatingStatus(true)
    try {
      const res = await fetch(`/api/ac/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: selectedStatus,
          alasan: statusReason || "Status diperbarui",
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal memperbarui status")
      }
      setStatusDialogOpen(false)
      setStatusReason("")
      refetch()
      toast.success("Status AC berhasil diperbarui")
    } catch (err: any) {
      toast.error(err.message || "Gagal memperbarui status")
    } finally {
      setUpdatingStatus(false)
    }
  }, [id, selectedStatus, statusReason, refetch])

  const handleCreateJadwal = useCallback(async () => {
    if (!plannedDate) {
      toast.error("Tanggal rencana harus diisi")
      return
    }
    setCreatingJadwal(true)
    try {
      const res = await fetch("/api/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acId: id,
          tanggalRencana: plannedDate,
          technicianId: selectedTechId || undefined,
          catatan: jadwalNotes || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal membuat jadwal")
      }
      setJadwalDialogOpen(false)
      setPlannedDate("")
      setSelectedTechId("")
      setJadwalNotes("")
      refetch()
      toast.success("Jadwal maintenance berhasil dibuat")
    } catch (err: any) {
      toast.error(err.message || "Gagal membuat jadwal")
    } finally {
      setCreatingJadwal(false)
    }
  }, [id, plannedDate, selectedTechId, jadwalNotes, refetch])

  const toggleLog = (logId: string) => {
    setExpandedLogs((prev) => {
      const next = new Set(prev)
      if (next.has(logId)) next.delete(logId)
      else next.add(logId)
      return next
    })
  }

  const statusHistoryForChart = (ac?.statusHistory || [])
    .slice()
    .reverse()
    .map((h: any) => ({
      date: format(new Date(h.createdAt), "MMM yy"),
      label: `${h.statusSebelum} → ${h.statusSesudah}`,
      value: h.statusSesudah === "HIJAU" ? 3 : h.statusSesudah === "KUNING" ? 2 : 1,
    }))

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-8 w-32" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardContent className="p-6">
                <div className="flex gap-6">
                  <Skeleton className="h-20 w-20 rounded-full" />
                  <div className="space-y-3 flex-1">
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-64" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardContent className="p-6 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-28" />
            </CardContent>
          </Card>
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (!ac) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 p-6">
        <AlertCircle className="h-12 w-12 text-gray-400" />
        <p className="text-gray-500 dark:text-gray-400 text-lg">
          Data AC tidak ditemukan
        </p>
        <Button variant="outline" onClick={refetch} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Coba Lagi
        </Button>
      </div>
    )
  }

  const canManage =
    session?.user?.role === "ADMIN" || session?.user?.role === "TEKNISI"

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/ac")}
          className="gap-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row gap-6">
              <div className="flex-shrink-0 flex flex-col items-center gap-3">
                {ac.foto ? (
                  <img
                    src={ac.foto}
                    alt={`Foto ${ac.kode}`}
                    className="h-20 w-20 rounded-lg object-cover border border-gray-200 dark:border-gray-700"
                  />
                ) : (
                  <StatusBadge status={ac.status} size="lg" />
                )}
                <span className="font-mono text-sm text-gray-500 dark:text-gray-400">
                  {ac.kode}
                </span>
              </div>

              <div className="flex-1 space-y-3">
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                  {ac.nama}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                    <Building2 className="h-4 w-4 text-gray-400" />
                    <span>
                      {ac.gedung?.nama}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                    <MapPin className="h-4 w-4 text-gray-400" />
                    <span>{ac.ruangan}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                    <Cpu className="h-4 w-4 text-gray-400" />
                    <span>
                      {ac.merk}
                      {ac.tipe ? ` - ${ac.tipe}` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
                    <Calendar className="h-4 w-4 text-gray-400" />
                    <span>
                      {ac.tanggalInstalasi
                        ? `Instalasi: ${formatDate(ac.tanggalInstalasi)}`
                        : "Instalasi: -"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    <UserIcon className="h-3.5 w-3.5" />
                    <span>
                      Teknisi:{" "}
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {ac.technician?.name || "Belum ditugaskan"}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Terakhir diperbarui: {formatDate(ac.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              Spesifikasi
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Merk</span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {ac.merk || "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Tipe</span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {ac.tipe || "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">
                  Kapasitas
                </span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {ac.kapasitasPK ? `${ac.kapasitasPK} PK` : "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">
                  Instalasi
                </span>
                <span className="font-medium text-gray-900 dark:text-gray-100">
                  {ac.tanggalInstalasi
                    ? formatDate(ac.tanggalInstalasi)
                    : "-"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
              {canManage && (
                <>
                  <Dialog
                    open={statusDialogOpen}
                    onOpenChange={(open) => {
                      setStatusDialogOpen(open)
                      if (open) {
                        setSelectedStatus(ac.status)
                        setStatusReason("")
                      }
                    }}
                  >
                    <DialogTrigger asChild>
                      <Button size="sm" className="w-full gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        Update Status
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Update Status AC</DialogTitle>
                        <DialogDescription>
                          Ubah status untuk {ac.kode} - {ac.nama}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Status Baru</Label>
                          <Select
                            value={selectedStatus}
                            onValueChange={(v) =>
                              setSelectedStatus(v as StatusOption)
                            }
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Pilih status" />
                            </SelectTrigger>
                            <SelectContent>
                              {statusOptions.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  <span className="flex items-center gap-2">
                                    <span
                                      className={`inline-block h-2 w-2 rounded-full ${getStatusColor(opt.value).dot}`}
                                    />
                                    {opt.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Alasan Perubahan</Label>
                          <Textarea
                            placeholder="Jelaskan alasan perubahan status..."
                            value={statusReason}
                            onChange={(e) => setStatusReason(e.target.value)}
                            rows={3}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => setStatusDialogOpen(false)}
                        >
                          Batal
                        </Button>
                        <Button
                          onClick={handleUpdateStatus}
                          disabled={updatingStatus}
                        >
                          {updatingStatus ? "Menyimpan..." : "Simpan"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <Dialog
                    open={jadwalDialogOpen}
                    onOpenChange={(open) => {
                      setJadwalDialogOpen(open)
                      if (open) {
                        setPlannedDate("")
                        setSelectedTechId(ac.technician?.id || "")
                        setJadwalNotes("")
                      }
                    }}
                  >
                    <DialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full gap-2"
                      >
                        <Wrench className="h-4 w-4" />
                        Jadwalkan Maintenance
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Jadwalkan Maintenance</DialogTitle>
                        <DialogDescription>
                          Buat jadwal pemeliharaan untuk {ac.kode} - {ac.nama}
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Teknisi</Label>
                          <Select
                            value={selectedTechId}
                            onValueChange={setSelectedTechId}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Pilih teknisi" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                Tidak ada
                              </SelectItem>
                              {teknisiList.map((t: any) => (
                                <SelectItem key={t.id} value={t.id}>
                                  {t.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>Tanggal Rencana</Label>
                          <Input
                            type="date"
                            value={plannedDate}
                            onChange={(e) => setPlannedDate(e.target.value)}
                            className="dark:[color-scheme:dark]"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Catatan</Label>
                          <Textarea
                            placeholder="Tambahkan catatan..."
                            value={jadwalNotes}
                            onChange={(e) => setJadwalNotes(e.target.value)}
                            rows={2}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button
                          variant="outline"
                          onClick={() => setJadwalDialogOpen(false)}
                        >
                          Batal
                        </Button>
                        <Button
                          onClick={handleCreateJadwal}
                          disabled={creatingJadwal}
                        >
                          {creatingJadwal ? "Menyimpan..." : "Simpan"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={refetch}
                className="w-full gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="riwayat" className="w-full">
        <TabsList>
          <TabsTrigger value="riwayat" className="gap-1.5">
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Riwayat Maintenance</span>
          </TabsTrigger>
          <TabsTrigger value="jadwal" className="gap-1.5">
            <Calendar className="h-4 w-4" />
            <span className="hidden sm:inline">Jadwal</span>
          </TabsTrigger>
          <TabsTrigger value="status" className="gap-1.5">
            <AlertCircle className="h-4 w-4" />
            <span className="hidden sm:inline">Riwayat Status</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="riwayat" className="mt-4">
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Tanggal
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Teknisi
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Jenis Pekerjaan
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Deskripsi
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Status Setelah
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {ac.maintenanceLogs?.length > 0 ? (
                    ac.maintenanceLogs.map((log: any) => (
                      <tr
                        key={log.id}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          {formatDate(log.tanggal)}
                        </td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          {log.technician?.name || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">
                            {getJenisPekerjaanLabel(log.jenisPekerjaan)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 max-w-xs">
                          <div className="flex flex-col gap-1">
                            <span className="text-gray-700 dark:text-gray-300 line-clamp-2">
                              {log.deskripsi || "-"}
                            </span>
                            {(log.fotoSebelum || log.fotoSesudah) && (
                              <button
                                onClick={() => toggleLog(log.id)}
                                className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline"
                              >
                                <Camera className="h-3 w-3" />
                                Lihat foto
                                {expandedLogs.has(log.id) ? (
                                  <ChevronDown className="h-3 w-3" />
                                ) : (
                                  <ChevronRight className="h-3 w-3" />
                                )}
                              </button>
                            )}
                            {expandedLogs.has(log.id) && (
                              <div className="flex gap-2 mt-1">
                                {log.fotoSebelum && (
                                  <img
                                    src={log.fotoSebelum}
                                    alt="Foto Sebelum"
                                    className="h-16 w-16 rounded-md object-cover border border-gray-200 dark:border-gray-600"
                                  />
                                )}
                                {log.fotoSesudah && (
                                  <img
                                    src={log.fotoSesudah}
                                    alt="Foto Sesudah"
                                    className="h-16 w-16 rounded-md object-cover border border-gray-200 dark:border-gray-600"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {log.statusSetelah ? (
                            <StatusBadge
                              status={log.statusSetelah}
                              size="sm"
                            />
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-12 text-center text-gray-400 dark:text-gray-500"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <FileText className="h-8 w-8 opacity-50" />
                          <p>Belum ada riwayat maintenance</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="jadwal" className="mt-4">
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Tgl Rencana
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Teknisi
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Catatan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {ac.jadwal?.length > 0 ? (
                    ac.jadwal.map((j: any) => (
                      <tr
                        key={j.id}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-gray-400" />
                            {formatDate(j.tanggalRencana)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          {j.technician?.name || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getJadwalStatusClass(j.status)}`}
                          >
                            {j.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 max-w-xs line-clamp-2">
                          {j.catatan || "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-12 text-center text-gray-400 dark:text-gray-500"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <Calendar className="h-8 w-8 opacity-50" />
                          <p>Belum ada jadwal maintenance</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="status" className="mt-4">
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Waktu
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Perubahan
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Alasan
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                      Oleh
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {ac.statusHistory?.length > 0 ? (
                    ac.statusHistory.map((h: any) => (
                      <tr
                        key={h.id}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                      >
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          <div className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-gray-400" />
                            {format(new Date(h.createdAt), "dd MMM yyyy, HH:mm")}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <StatusBadge
                              status={h.statusSebelum}
                              size="sm"
                              className="scale-90"
                            />
                            <ChevronRight className="h-3 w-3 text-gray-400" />
                            <StatusBadge
                              status={h.statusSesudah}
                              size="sm"
                              className="scale-90"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 max-w-xs">
                          {h.alasan || "-"}
                        </td>
                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                          {h.user?.name || "-"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-12 text-center text-gray-400 dark:text-gray-500"
                      >
                        <div className="flex flex-col items-center gap-2">
                          <History className="h-8 w-8 opacity-50" />
                          <p>Belum ada riwayat perubahan status</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {statusHistoryForChart.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4 text-gray-400" />
              Grafik Tren Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart
                data={statusHistoryForChart}
                margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#e5e7eb"
                  className="dark:opacity-20"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 12 }}
                  stroke="#9ca3af"
                />
                <YAxis
                  domain={[0, 4]}
                  ticks={[1, 2, 3]}
                  tickFormatter={(v) =>
                    v === 1 ? "Merah" : v === 2 ? "Kuning" : "Hijau"
                  }
                  tick={{ fontSize: 12 }}
                  stroke="#9ca3af"
                />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: "0.5rem",
                    border: "1px solid #e5e7eb",
                  }}
                  formatter={(value: number) => [
                    value === 3 ? "Hijau" : value === 2 ? "Kuning" : "Merah",
                    "Status",
                  ]}
                  labelFormatter={(label) => `Periode: ${label}`}
                />
                <Legend />
                <Line
                  type="stepAfter"
                  dataKey="value"
                  name="Status"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 4, fill: "#3b82f6" }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
