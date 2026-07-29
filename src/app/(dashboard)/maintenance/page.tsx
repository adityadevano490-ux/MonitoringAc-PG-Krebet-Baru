"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { DataTable, Column } from "@/components/dashboard/data-table"
import { StatusBadge } from "@/components/ac/status-badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { formatDate, formatDateTime, getJenisPekerjaanLabel, getStatusColor } from "@/lib/utils"
import { Plus, Search, Filter, ClipboardList, Wrench, Calendar, Upload, X, Camera } from "lucide-react"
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

interface MaintenanceLog {
  id: string
  acId: string
  tanggal: string
  jenisPekerjaan: string
  deskripsi: string
  statusSetelah: "MERAH" | "KUNING" | "HIJAU"
  fotoSebelum: string | null
  fotoSesudah: string | null
  durasiMenit: number | null
  biaya: number | null
  ac: { id: string; kode: string; nama: string; ruangan: string; status: string }
  technician: { id: string; name: string; email: string }
}

const JENIS_PEKERJAAN_OPTIONS = [
  { value: "PEMBERSIHAN", label: "Pembersihan" },
  { value: "PENGISIAN_FREON", label: "Pengisian Freon" },
  { value: "GANTI_SPAREPART", label: "Ganti Sparepart" },
  { value: "INSPEKSI", label: "Inspeksi" },
  { value: "PERBAIKAN", label: "Perbaikan" },
  { value: "LAINNYA", label: "Lainnya" },
]

const STATUS_OPTIONS = [
  { value: "MERAH", label: "Merah" },
  { value: "KUNING", label: "Kuning" },
  { value: "HIJAU", label: "Hijau" },
]

export default function MaintenancePage() {
  const { data: session } = useSession()
  const router = useRouter()
  const userRole = session?.user?.role

  const [logs, setLogs] = useState<MaintenanceLog[]>([])
  const [loading, setLoading] = useState(true)
  const [acList, setAcList] = useState<AC[]>([])
  const [technicians, setTechnicians] = useState<User[]>([])
  const [acSearch, setAcSearch] = useState("")

  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState<string>("ALL")
  const [filterJenis, setFilterJenis] = useState<string>("ALL")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedLog, setSelectedLog] = useState<MaintenanceLog | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({
    acId: "",
    tanggal: new Date().toISOString().split("T")[0],
    jenisPekerjaan: "",
    technicianId: "",
    deskripsi: "",
    statusSetelah: "",
    durasiMenit: "",
    biaya: "",
  })
  const [fotoSebelum, setFotoSebelum] = useState<File | null>(null)
  const [fotoSesudah, setFotoSesudah] = useState<File | null>(null)
  const [fotoSebelumPreview, setFotoSebelumPreview] = useState<string>("")
  const [fotoSesudahPreview, setFotoSesudahPreview] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("limit", "50")
      if (startDate) params.set("startDate", startDate)
      if (endDate) params.set("endDate", endDate)

      const res = await fetch(`/api/maintenance?${params.toString()}`)
      if (!res.ok) throw new Error("Gagal memuat data")
      const json = await res.json()
      setLogs(json.data || [])
    } catch {
      toast.error("Gagal memuat data maintenance")
    } finally {
      setLoading(false)
    }
  }

  const fetchAcList = async () => {
    try {
      const res = await fetch(`/api/ac?limit=100`)
      if (!res.ok) throw new Error("Gagal memuat data AC")
      const json = await res.json()
      setAcList(json.data || [])
    } catch {
      toast.error("Gagal memuat data AC")
    }
  }

  const fetchTechnicians = async () => {
    try {
      const res = await fetch(`/api/users?role=TEKNISI`)
      if (!res.ok) {
        const resAdmin = await fetch(`/api/users`)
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
    fetchLogs()
    fetchAcList()
    fetchTechnicians()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate])

  const filteredLogs = logs.filter((log) => {
    if (searchTerm && !log.ac.kode.toLowerCase().includes(searchTerm.toLowerCase()) && !log.ac.nama.toLowerCase().includes(searchTerm.toLowerCase())) return false
    if (filterStatus !== "ALL" && log.statusSetelah !== filterStatus) return false
    if (filterJenis !== "ALL" && log.jenisPekerjaan !== filterJenis) return false
    return true
  })

  const handleFileChange = (file: File | null, setFile: (f: File | null) => void, setPreview: (p: string) => void) => {
    if (file) {
      setFile(file)
      setPreview(URL.createObjectURL(file))
    } else {
      setFile(null)
      setPreview("")
    }
  }

  const uploadFile = async (file: File): Promise<string | null> => {
    const fd = new FormData()
    fd.append("file", file)
    const res = await fetch("/api/upload", { method: "POST", body: fd })
    if (!res.ok) throw new Error("Upload gagal")
    const json = await res.json()
    return json.url
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.acId || !form.jenisPekerjaan || !form.deskripsi) {
      toast.error("Silakan isi AC, Jenis Pekerjaan, dan Deskripsi")
      return
    }
    setSubmitting(true)
    try {
      let fotoSebelumUrl = null
      let fotoSesudahUrl = null
      if (fotoSebelum) fotoSebelumUrl = await uploadFile(fotoSebelum)
      if (fotoSesudah) fotoSesudahUrl = await uploadFile(fotoSesudah)

      const payload: Record<string, unknown> = {
        acId: form.acId,
        tanggal: form.tanggal || undefined,
        jenisPekerjaan: form.jenisPekerjaan,
        deskripsi: form.deskripsi,
        statusSetelah: form.statusSetelah || undefined,
        technicianId: form.technicianId || undefined,
        fotoSebelum: fotoSebelumUrl,
        fotoSesudah: fotoSesudahUrl,
      }
      if (form.durasiMenit) payload.durasiMenit = parseInt(form.durasiMenit)
      if (form.biaya) payload.biaya = parseFloat(form.biaya)

      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menyimpan")
      }
      toast.success("Maintenance berhasil dicatat")
      setFormOpen(false)
      resetForm()
      fetchLogs()
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan")
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setForm({
      acId: "",
      tanggal: new Date().toISOString().split("T")[0],
      jenisPekerjaan: "",
      technicianId: "",
      deskripsi: "",
      statusSetelah: "",
      durasiMenit: "",
      biaya: "",
    })
    setFotoSebelum(null)
    setFotoSesudah(null)
    setFotoSebelumPreview("")
    setFotoSesudahPreview("")
    setAcSearch("")
  }

  const filteredAcList = acList.filter(
    (ac) => acSearch === "" || ac.kode.toLowerCase().includes(acSearch.toLowerCase()) || ac.nama.toLowerCase().includes(acSearch.toLowerCase()) || ac.ruangan.toLowerCase().includes(acSearch.toLowerCase())
  )

  const columns: Column<MaintenanceLog>[] = [
    {
      key: "ac",
      header: "AC",
      sortable: true,
      render: (item) => (
        <div>
          <p className="font-medium text-gray-900 dark:text-gray-100">{item.ac.kode}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{item.ac.ruangan}</p>
        </div>
      ),
    },
    {
      key: "tanggal",
      header: "Tanggal",
      sortable: true,
      render: (item) => <span className="text-gray-600 dark:text-gray-300">{formatDateTime(item.tanggal)}</span>,
    },
    {
      key: "technician",
      header: "Teknisi",
      render: (item) => <span className="text-gray-600 dark:text-gray-300">{item.technician?.name || "-"}</span>,
    },
    {
      key: "jenisPekerjaan",
      header: "Jenis Pekerjaan",
      sortable: true,
      render: (item) => {
        const label = getJenisPekerjaanLabel(item.jenisPekerjaan)
        const colorMap: Record<string, string> = {
          PEMBERSIHAN: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
          PENGISIAN_FREON: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
          GANTI_SPAREPART: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
          INSPEKSI: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
          PERBAIKAN: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
          LAINNYA: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
        }
        return <Badge className={colorMap[item.jenisPekerjaan] || "bg-gray-100 text-gray-800"} variant="secondary">{label}</Badge>
      },
    },
    {
      key: "deskripsi",
      header: "Deskripsi",
      className: "max-w-[200px]",
      render: (item) => (
        <p className="truncate max-w-[200px] text-gray-600 dark:text-gray-300" title={item.deskripsi}>
          {item.deskripsi}
        </p>
      ),
    },
    {
      key: "statusSetelah",
      header: "Status Setelah",
      sortable: true,
      render: (item) => <StatusBadge status={item.statusSetelah} size="sm" />,
    },
    {
      key: "foto",
      header: "Foto",
      className: "text-center",
      render: (item) => (
        <div className="flex items-center justify-center gap-1">
          {item.fotoSebelum ? (
            <Camera className="h-4 w-4 text-blue-500" />
          ) : (
            <Camera className="h-4 w-4 text-gray-300 dark:text-gray-600" />
          )}
          {item.fotoSesudah ? (
            <Camera className="h-4 w-4 text-green-500" />
          ) : (
            <Camera className="h-4 w-4 text-gray-300 dark:text-gray-600" />
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Manajemen Maintenance</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Kelola riwayat perawatan dan perbaikan AC</p>
        </div>
        {(userRole === "ADMIN" || userRole === "TEKNISI") && (
          <Dialog open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) resetForm() }}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Input Maintenance
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-blue-600" />
                  Input Maintenance Baru
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-5 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="acId">AC <span className="text-red-500">*</span></Label>
                  <Select value={form.acId} onValueChange={(v) => setForm({ ...form, acId: v })}>
                    <SelectTrigger id="acId">
                      <SelectValue placeholder="Cari dan pilih AC..." />
                    </SelectTrigger>
                    <SelectContent>
                      <div className="px-2 py-2 sticky top-0 bg-white dark:bg-gray-800 z-10 border-b border-gray-100 dark:border-gray-700">
                        <div className="relative">
                          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                          <Input placeholder="Cari AC..." value={acSearch} onChange={(e) => setAcSearch(e.target.value)} className="pl-7 h-8 text-xs" />
                        </div>
                      </div>
                      {filteredAcList.length === 0 ? (
                        <p className="px-2 py-3 text-sm text-gray-400 text-center">Tidak ada AC</p>
                      ) : (
                        filteredAcList.map((ac) => (
                          <SelectItem key={ac.id} value={ac.id}>
                            <span className="font-medium">{ac.kode}</span>
                            <span className="ml-2 text-gray-500 text-xs">{ac.ruangan}</span>
                            <span className={`ml-2 inline-block h-1.5 w-1.5 rounded-full ${getStatusColor(ac.status).dot}`} />
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="tanggal">Tanggal</Label>
                    <Input id="tanggal" type="date" value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} className="dark:[color-scheme:dark]" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="jenisPekerjaan">Jenis Pekerjaan <span className="text-red-500">*</span></Label>
                    <Select value={form.jenisPekerjaan} onValueChange={(v) => setForm({ ...form, jenisPekerjaan: v })}>
                      <SelectTrigger id="jenisPekerjaan">
                        <SelectValue placeholder="Pilih jenis..." />
                      </SelectTrigger>
                      <SelectContent>
                        {JENIS_PEKERJAAN_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="technicianId">Teknisi</Label>
                  <Select value={form.technicianId} onValueChange={(v) => setForm({ ...form, technicianId: v })}>
                    <SelectTrigger id="technicianId">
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
                  <Label htmlFor="deskripsi">Deskripsi <span className="text-red-500">*</span></Label>
                  <Textarea id="deskripsi" placeholder="Deskripsikan pekerjaan yang dilakukan..." rows={3} value={form.deskripsi} onChange={(e) => setForm({ ...form, deskripsi: e.target.value })} required />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="statusSetelah">Status Setelah Maintenance</Label>
                  <Select value={form.statusSetelah} onValueChange={(v) => setForm({ ...form, statusSetelah: v })}>
                    <SelectTrigger id="statusSetelah">
                      <SelectValue placeholder="Pilih status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <span className="flex items-center gap-2">
                            <span className={`inline-block h-2 w-2 rounded-full ${getStatusColor(opt.value as any).dot}`} />
                            {opt.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Foto Sebelum</Label>
                    <div className="flex flex-col gap-2">
                      {fotoSebelumPreview ? (
                        <div className="relative w-full h-32 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                          <img src={fotoSebelumPreview} alt="Preview sebelum" className="w-full h-full object-cover" />
                          <button type="button" onClick={() => handleFileChange(null, setFotoSebelum, setFotoSebelumPreview)} className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors">
                          <Upload className="h-5 w-5 text-gray-400 mb-1" />
                          <span className="text-xs text-gray-500">Upload Foto</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] || null, setFotoSebelum, setFotoSebelumPreview)} />
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Foto Sesudah</Label>
                    <div className="flex flex-col gap-2">
                      {fotoSesudahPreview ? (
                        <div className="relative w-full h-32 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                          <img src={fotoSesudahPreview} alt="Preview sesudah" className="w-full h-full object-cover" />
                          <button type="button" onClick={() => handleFileChange(null, setFotoSesudah, setFotoSesudahPreview)} className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white hover:bg-black/80">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors">
                          <Upload className="h-5 w-5 text-gray-400 mb-1" />
                          <span className="text-xs text-gray-500">Upload Foto</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFileChange(e.target.files?.[0] || null, setFotoSesudah, setFotoSesudahPreview)} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="durasi">Durasi (menit)</Label>
                    <Input id="durasi" type="number" min="1" placeholder="Misal: 60" value={form.durasiMenit} onChange={(e) => setForm({ ...form, durasiMenit: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="biaya">Biaya (Rp)</Label>
                    <Input id="biaya" type="number" min="0" placeholder="Opsional" value={form.biaya} onChange={(e) => setForm({ ...form, biaya: e.target.value })} />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button type="button" variant="outline" onClick={() => { setFormOpen(false); resetForm() }}>Batal</Button>
                  <Button type="submit" disabled={submitting} className="gap-2">
                    {submitting ? "Menyimpan..." : "Simpan Maintenance"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input placeholder="Cari kode atau nama AC..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-400" />
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status</SelectItem>
                  <SelectItem value="MERAH">Merah</SelectItem>
                  <SelectItem value="KUNING">Kuning</SelectItem>
                  <SelectItem value="HIJAU">Hijau</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterJenis} onValueChange={setFilterJenis}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="Jenis Pekerjaan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Jenis</SelectItem>
                  {JENIS_PEKERJAAN_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                <Calendar className="h-3.5 w-3.5" />
                Rentang Tanggal
              </Label>
              <div className="flex items-center gap-2">
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-[160px] dark:[color-scheme:dark]" />
                <span className="text-gray-400 text-sm">s/d</span>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-[160px] dark:[color-scheme:dark]" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <DataTable
        columns={columns}
        data={filteredLogs}
        isLoading={loading}
        emptyMessage="Belum ada data maintenance"
        onRowClick={(log) => { setSelectedLog(log); setDetailOpen(true) }}
      />

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-[550px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-blue-600" />
              Detail Maintenance
            </DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-5 mt-2">
              <div className="flex items-start gap-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-800/50">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">AC</span>
                      <p className="font-semibold text-gray-900 dark:text-gray-100">{selectedLog.ac.kode} - {selectedLog.ac.nama}</p>
                      <p className="text-sm text-gray-500">{selectedLog.ac.ruangan}</p>
                    </div>
                    <StatusBadge status={selectedLog.statusSetelah} size="sm" />
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Tanggal</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">{formatDateTime(selectedLog.tanggal)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Jenis Pekerjaan</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">{getJenisPekerjaanLabel(selectedLog.jenisPekerjaan)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Teknisi</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">{selectedLog.technician?.name || "-"}</p>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500 dark:text-gray-400">Durasi</span>
                      <p className="font-medium text-gray-700 dark:text-gray-300">{selectedLog.durasiMenit ? `${selectedLog.durasiMenit} menit` : "-"}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-xs text-gray-500 dark:text-gray-400">Deskripsi</Label>
                <p className="mt-1 text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{selectedLog.deskripsi}</p>
              </div>

              {selectedLog.biaya != null && (
                <div>
                  <Label className="text-xs text-gray-500 dark:text-gray-400">Biaya</Label>
                  <p className="mt-1 text-sm font-medium text-gray-700 dark:text-gray-300">Rp {selectedLog.biaya.toLocaleString("id-ID")}</p>
                </div>
              )}

              {(selectedLog.fotoSebelum || selectedLog.fotoSesudah) && (
                <div className="grid grid-cols-2 gap-4">
                  {selectedLog.fotoSebelum && (
                    <div>
                      <Label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Foto Sebelum</Label>
                      <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                        <img src={selectedLog.fotoSebelum} alt="Foto sebelum" className="w-full h-40 object-cover" />
                      </div>
                    </div>
                  )}
                  {selectedLog.fotoSesudah && (
                    <div>
                      <Label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Foto Sesudah</Label>
                      <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
                        <img src={selectedLog.fotoSesudah} alt="Foto sesudah" className="w-full h-40 object-cover" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
