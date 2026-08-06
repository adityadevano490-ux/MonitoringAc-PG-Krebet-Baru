"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { toast } from "sonner"
import { Building2, Plus, Edit, Trash2, Loader2, MapPin } from "lucide-react"

const NAMA_GEDUNG_OPTIONS = [
  "GM",
  "TUK",
  "SDM",
  "QC",
  "Tanaman",
  "Instalasi 1",
  "Instalasi 2",
  "Pabrik 1",
  "Pabrik 2",
] as const

interface Gedung {
  id: string
  nama: string
  lokasi: string
  _count?: { ac: number }
}

export default function GedungPage() {
  const { data: session } = useSession()
  const [gedungList, setGedungList] = useState<Gedung[]>([])
  const [loading, setLoading] = useState(true)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingGedung, setEditingGedung] = useState<Gedung | null>(null)
  const [formNama, setFormNama] = useState("")
  const [formLokasi, setFormLokasi] = useState("")
  const [formSaving, setFormSaving] = useState(false)

  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; id: string; nama: string }>({ open: false, id: "", nama: "" })
  const [deleting, setDeleting] = useState(false)

  useEffect(() => { fetchGedung() }, [])

  const fetchGedung = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/gedung")
      if (res.ok) setGedungList(await res.json())
    } catch { toast.error("Gagal memuat data gedung") }
    finally { setLoading(false) }
  }

  const openAddDialog = () => {
    setEditingGedung(null)
    setFormNama("")
    setFormLokasi("")
    setDialogOpen(true)
  }

  const openEditDialog = (g: Gedung) => {
    setEditingGedung(g)
    setFormNama(g.nama)
    setFormLokasi(g.lokasi || "")
    setDialogOpen(true)
  }

  const handleNamaGedungChange = (namaGedung: string) => {
    setFormNama(namaGedung)
    // Auto-fill lokasi dari gedung yang dipilih
    const selected = gedungList.find(g => g.nama === namaGedung)
    if (selected && !editingGedung) {
      setFormLokasi(selected.lokasi)
    }
  }

  const handleSave = async () => {
    if (!formNama) { toast.error("Nama gedung wajib dipilih"); return }
    if (!formLokasi.trim()) { toast.error("Lokasi wajib diisi"); return }
    setFormSaving(true)
    try {
      const res = await fetch("/api/gedung", {
        method: editingGedung ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingGedung ? { id: editingGedung.id } : {}),
          nama: formNama.trim(),
          lokasi: formLokasi,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menyimpan")
      }
      toast.success(editingGedung ? "Gedung berhasil diperbarui" : "Gedung berhasil ditambahkan")
      setDialogOpen(false)
      fetchGedung()
    } catch (e: any) {
      toast.error(e.message || "Gagal menyimpan gedung")
    } finally {
      setFormSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const res = await fetch(`/api/gedung?id=${deleteDialog.id}`, { method: "DELETE" })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menghapus")
      }
      toast.success("Gedung berhasil dihapus")
      setDeleteDialog({ open: false, id: "", nama: "" })
      fetchGedung()
    } catch (e: any) {
      toast.error(e.message || "Gagal menghapus gedung")
    } finally {
      setDeleting(false)
    }
  }

  if (session?.user?.role !== "ADMIN") {
    return (
      <div className="flex items-center justify-center h-96">
        <Card className="text-center p-12">
          <CardContent className="pt-6">
            <p className="text-gray-500 dark:text-gray-400 text-lg">Akses ditolak. Hanya admin yang dapat mengakses halaman ini.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Manajemen Gedung</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Kelola data gedung</p>
        </div>
        <Button onClick={openAddDialog} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Tambah Gedung
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map(i => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-3">
                  <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : gedungList.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Building2 className="h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400 text-lg">Belum ada gedung terdaftar</p>
            <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">Klik "Tambah Gedung" untuk menambahkan</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gedungList.map(g => (
            <Card key={g.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="space-y-2 flex-1">
                    <h3 className="font-semibold text-lg text-gray-900 dark:text-gray-100 flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-blue-500" />
                      {g.nama}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {g.lokasi}
                    </p>
                    <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                      <span>{g._count?.ac || 0} unit AC</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 ml-4">
                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(g)} className="h-8 w-8 text-gray-400 hover:text-blue-600">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteDialog({ open: true, id: g.id, nama: g.nama })}
                      className="h-8 w-8 text-gray-400 hover:text-red-600"
                      disabled={(g._count?.ac || 0) > 0}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingGedung ? "Edit Gedung" : "Tambah Gedung Baru"}</DialogTitle>
            <DialogDescription>
              {editingGedung ? "Perbarui informasi gedung" : "Isi data gedung yang akan didaftarkan"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Nama Gedung *</Label>
              <Select value={formNama} onValueChange={handleNamaGedungChange} disabled={editingGedung !== null}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih nama gedung" />
                </SelectTrigger>
                <SelectContent>
                  {NAMA_GEDUNG_OPTIONS.map(opt => (
                    <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Lokasi *</Label>
              <Input placeholder="Contoh: Lantai 2, Ruang HRD" value={formLokasi} onChange={e => setFormLokasi(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={formSaving}>
              {formSaving && <Loader2 className="h-4 w-4 animate-spin mr-1" />}
              {formSaving ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteDialog.open}
        onOpenChange={(open) => !open && setDeleteDialog({ open: false, id: "", nama: "" })}
        title="Hapus Gedung"
        description={`Apakah Anda yakin ingin menghapus gedung "${deleteDialog.nama}"? Tindakan ini tidak dapat dibatalkan.`}
        confirmLabel={deleting ? "Menghapus..." : "Hapus"}
        variant="destructive"
        onConfirm={handleDelete}
        loading={deleting}
      />
    </div>
  )
}
