"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { useSession } from "next-auth/react"
import { Eye, Plus, Filter, RefreshCw, Search, X, Loader2, Camera } from "lucide-react"
import { useACList } from "@/hooks/use-ac"
import { useACStore } from "@/stores/ac-store"
import { DataTable, type Column } from "@/components/dashboard/data-table"
import { StatusBadge } from "@/components/ac/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getStatusColor, formatDate } from "@/lib/utils"

interface Gedung {
  id: string
  nama: string
}

export default function DACListPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [gedungList, setGedungList] = useState<Gedung[]>([])
  const [debouncedSearch, setDebouncedSearch] = useState("")

  const {
    searchQuery,
    statusFilter,
    selectedGedungId,
    setSearchQuery,
    setStatusFilter,
    setSelectedGedungId,
    resetFilters,
  } = useACStore()

  const { acList, total, loading: acLoading, refetch: acRefetch } = useACList({
    search: debouncedSearch,
    status: statusFilter,
    gedungId: selectedGedungId || undefined,
    limit: 50,
  })

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 400)
    return () => clearTimeout(timer)
  }, [searchQuery])

  useEffect(() => {
    fetch("/api/gedung")
      .then((res) => res.json())
      .then(setGedungList)
      .catch(() => {})
  }, [])

  const canAdd = session?.user?.role === "ADMIN" || session?.user?.role === "TEKNISI"

  const [dialogOpen, setDialogOpen] = useState(false)
  const [formKode, setFormKode] = useState("")
  const [formNama, setFormNama] = useState("")
  const [formMerk, setFormMerk] = useState("")
  const [formTipe, setFormTipe] = useState("")
  const [formPK, setFormPK] = useState("")
  const [formGedungId, setFormGedungId] = useState("")
  const [formRuangan, setFormRuangan] = useState("")
  const [formTechnicianId, setFormTechnicianId] = useState("")
  const [formFoto, setFormFoto] = useState<File | null>(null)
  const [formFotoPreview, setFormFotoPreview] = useState("")
  const [formSaving, setFormSaving] = useState(false)
  const [teknisiList, setTeknisiList] = useState<any[]>([])

  useEffect(() => {
    fetch("/api/users?role=TEKNISI").then(r => r.json()).then(d => {
      if (Array.isArray(d)) setTeknisiList(d)
    }).catch(() => {})
  }, [])

  const handleFotoChange = (file: File | null) => {
    if (file) {
      setFormFoto(file)
      setFormFotoPreview(URL.createObjectURL(file))
    } else {
      setFormFoto(null)
      setFormFotoPreview("")
    }
  }

  const uploadFoto = async (file: File): Promise<string | null> => {
    const fd = new FormData()
    fd.append("file", file)
    const res = await fetch("/api/upload", { method: "POST", body: fd })
    if (!res.ok) throw new Error("Upload foto gagal")
    const json = await res.json()
    return json.url
  }

  const handleAddAC = async () => {
    if (!formKode || !formNama || !formMerk || !formGedungId || !formRuangan) {
      return
    }
    setFormSaving(true)
    try {
      let fotoUrl: string | null = null
      if (formFoto) fotoUrl = await uploadFoto(formFoto)
      const res = await fetch("/api/ac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kode: formKode,
          nama: formNama,
          merk: formMerk,
          tipe: formTipe || null,
          kapasitasPK: formPK || null,
          gedungId: formGedungId,
          ruangan: formRuangan,
          technicianId: formTechnicianId || null,
          foto: fotoUrl,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menambah AC")
      }
      setDialogOpen(false)
      setFormKode(""); setFormNama(""); setFormMerk(""); setFormTipe(""); setFormPK("")
      setFormGedungId(""); setFormRuangan(""); setFormTechnicianId("")
      setFormFoto(null); setFormFotoPreview("")
      acRefetch()
    } catch (e: any) {
      alert(e.message || "Gagal menambah AC. Coba lagi.")
    } finally {
      setFormSaving(false)
    }
  }

  const columns: Column<any>[] = [
    {
      key: "kode",
      header: "Kode AC",
      className: "font-mono font-semibold",
      render: (item) => (
        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
          {item.kode}
        </span>
      ),
    },
    { key: "nama", header: "Nama AC" },
    {
      key: "lokasi",
      header: "Lokasi",
      render: (item) => (
        <span className="text-gray-600 dark:text-gray-400 text-xs">
          {item.gedung?.nama}, {item.ruangan}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => <StatusBadge status={item.status} size="sm" />,
    },
    {
      key: "maintenanceTerakhir",
      header: "Maintenance Terakhir",
      render: (item) => (
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {item._count?.maintenanceLogs && item._count.maintenanceLogs > 0
            ? formatDate(item.maintenanceLogs?.[0]?.tanggal ?? item.updatedAt)
            : "Belum ada"}
        </span>
      ),
    },
    {
      key: "teknisi",
      header: "Teknisi",
      render: (item) => (
        <span className="text-xs">{item.technician?.name || "-"}</span>
      ),
    },
    {
      key: "aksi",
      header: "Aksi",
      className: "w-[60px]",
      render: (item) => (
        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.stopPropagation()
            router.push(`/ac/${item.id}`)
          }}
          className="h-8 w-8 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400"
          aria-label={`Lihat detail ${item.kode}`}
        >
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            Daftar AC
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {total != null ? `${total} unit AC terdaftar` : "Memuat..."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={acRefetch}
            className="gap-1.5"
          >
            <RefreshCw className="h-4 w-4" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          {canAdd && (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5">
                  <Plus className="h-4 w-4" />
                  <span>Tambah AC</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Tambah AC Baru</DialogTitle>
                  <DialogDescription>Isi data unit AC yang akan didaftarkan.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="kode">Kode AC *</Label>
                      <Input id="kode" placeholder="AC-A-1-01" value={formKode} onChange={e => setFormKode(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="nama">Nama AC *</Label>
                      <Input id="nama" placeholder="AC Lobby" value={formNama} onChange={e => setFormNama(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="merk">Merk *</Label>
                      <Input id="merk" placeholder="Daikin" value={formMerk} onChange={e => setFormMerk(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="tipe">Tipe</Label>
                      <Input id="tipe" placeholder="Split / Cassette" value={formTipe} onChange={e => setFormTipe(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="pk">Kapasitas (PK)</Label>
                      <Input id="pk" type="number" step="0.5" placeholder="1.5" value={formPK} onChange={e => setFormPK(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="ruangan">Ruangan *</Label>
                      <Input id="ruangan" placeholder="Ruang Server" value={formRuangan} onChange={e => setFormRuangan(e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Foto AC</Label>
                    <div className="flex flex-col gap-2">
                      {formFotoPreview ? (
                        <div className="relative w-full h-40 rounded-xl overflow-hidden border-2 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                          <img src={formFotoPreview} alt="Preview" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleFotoChange(null)}
                            className="absolute top-2 right-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-36 rounded-xl border-2 border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-all duration-200">
                          <Camera className="h-8 w-8 text-gray-400 dark:text-gray-500 mb-2" />
                          <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Klik untuk upload foto</span>
                          <span className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">JPG, PNG, WEBP (max 5MB)</span>
                          <Input
                            id="foto"
                            type="file"
                            accept="image/*"
                            onChange={e => handleFotoChange(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Gedung *</Label>
                    <Select value={formGedungId} onValueChange={setFormGedungId}>
                      <SelectTrigger><SelectValue placeholder="Pilih lokasi" /></SelectTrigger>
                      <SelectContent>
                        {gedungList.map(g => <SelectItem key={g.id} value={g.id}>{g.nama}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Teknisi Penanggung Jawab</Label>
                    <Select value={formTechnicianId} onValueChange={setFormTechnicianId}>
                      <SelectTrigger><SelectValue placeholder="Pilih teknisi (opsional)" /></SelectTrigger>
                      <SelectContent>
                        {teknisiList.map((t: any) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
                  <Button onClick={handleAddAC} disabled={formSaving}>
                    {formSaving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
                    {formSaving ? "Menyimpan..." : "Simpan"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800/50">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Cari kode, nama, ruangan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              aria-label="Hapus pencarian"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v)}
        >
          <SelectTrigger className="w-[140px] h-9 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Semua Status</SelectItem>
            <SelectItem value="MERAH">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-red-500" />
                Merah
              </span>
            </SelectItem>
            <SelectItem value="KUNING">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-yellow-500" />
                Kuning
              </span>
            </SelectItem>
            <SelectItem value="HIJAU">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
                Hijau
              </span>
            </SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={selectedGedungId || "all"}
          onValueChange={(v) =>
            setSelectedGedungId(v === "all" ? "" : v)
          }
        >
          <SelectTrigger className="w-[180px] h-9 text-sm">
            <SelectValue placeholder="Gedung" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Gedung</SelectItem>
            {gedungList.map((g) => (
              <SelectItem key={g.id} value={g.id}>
                {g.nama}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          variant="ghost"
          size="sm"
          onClick={resetFilters}
          className="h-9 gap-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <Filter className="h-4 w-4" />
          Reset
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={acList}
        isLoading={acLoading}
        emptyMessage="Tidak ada data AC ditemukan"
        onRowClick={(item) => router.push(`/ac/${item.id}`)}
        pageSize={15}
      />
    </div>
  )
}
