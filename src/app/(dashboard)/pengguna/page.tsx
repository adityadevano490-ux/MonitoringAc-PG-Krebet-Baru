"use client"

import { useState, useEffect, useCallback } from "react"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { DataTable, type Column } from "@/components/dashboard/data-table"
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { formatDate } from "@/lib/utils"
import { Plus, Search, Shield, User as UserIcon, Wrench, Eye, Edit, Trash2, Users } from "lucide-react"
import { toast } from "sonner"

interface User {
  id: string
  name: string
  email: string
  role: string
  telegramId: string | null
  phone: string | null
  avatar: string | null
  createdAt: string
}

const ROLE_ICON: Record<string, React.ElementType> = {
  ADMIN: Shield,
  TEKNISI: Wrench,
  VIEWER: Eye,
}

const ROLE_BADGE_CLASS: Record<string, string> = {
  ADMIN: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  TEKNISI: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  VIEWER: "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300",
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Admin",
  TEKNISI: "Teknisi",
  VIEWER: "Viewer",
}

const INITIAL_FORM = {
  name: "",
  email: "",
  role: "VIEWER",
  password: "",
  telegramId: "",
  phone: "",
}

export default function PenggunaPage() {
  const { data: session } = useSession()
  const router = useRouter()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const isAdmin = session?.user?.role === "ADMIN"

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      const res = await fetch(`/api/users?${params.toString()}`)
      if (res.status === 403) {
        toast.error("Akses ditolak")
        return
      }
      const data = await res.json()
      setUsers(Array.isArray(data) ? data : [])
    } catch {
      toast.error("Gagal memuat data pengguna")
    } finally {
      setLoading(false)
    }
  }, [search])

  useEffect(() => {
    if (!isAdmin) return
    fetchUsers()
  }, [fetchUsers, isAdmin])

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setEditingUser(null)
  }

  const openAddDialog = () => {
    resetForm()
    setDialogOpen(true)
  }

  const openEditDialog = (user: User) => {
    setEditingUser(user)
    setForm({
      name: user.name,
      email: user.email,
      role: user.role,
      password: "",
      telegramId: user.telegramId || "",
      phone: user.phone || "",
    })
    setDialogOpen(true)
  }

  const handleSubmit = async () => {
    if (!form.name || !form.email) {
      toast.error("Nama dan email wajib diisi")
      return
    }
    if (!editingUser && !form.password) {
      toast.error("Password wajib diisi untuk pengguna baru")
      return
    }

    setSubmitting(true)
    try {
      if (editingUser) {
        const body: Record<string, string> = {
          name: form.name,
          email: form.email,
          role: form.role,
          telegramId: form.telegramId,
          phone: form.phone,
        }
        if (form.password) body.password = form.password

        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error || "Gagal mengupdate pengguna")
        }
        toast.success("Pengguna berhasil diperbarui")
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            role: form.role,
            password: form.password,
            telegramId: form.telegramId || null,
            phone: form.phone || null,
          }),
        })
        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error || "Gagal menambahkan pengguna")
        }
        toast.success("Pengguna baru berhasil ditambahkan")
      }
      setDialogOpen(false)
      resetForm()
      fetchUsers()
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true)
    try {
      const res = await fetch(`/api/users/${deleteTarget.id}`, { method: "DELETE" })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus pengguna")
      }
      toast.success("Pengguna berhasil dihapus permanen")
      setDeleteTarget(null)
      fetchUsers()
    } catch (err: any) {
      toast.error(err.message || "Gagal menghapus pengguna")
    } finally {
      setDeleteLoading(false)
    }
  }

  const adminCount = users.filter((u) => u.role === "ADMIN").length
  const teknisiCount = users.filter((u) => u.role === "TEKNISI").length
  const viewerCount = users.filter((u) => u.role === "VIEWER").length

  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            <Shield className="h-12 w-12 mx-auto text-gray-300 dark:text-gray-600" />
            <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-gray-100">Akses Ditolak</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Halaman ini hanya dapat diakses oleh Administrator.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const columns: Column<User>[] = [
    { key: "name", header: "Nama", sortable: true },
    { key: "email", header: "Email", sortable: true },
    {
      key: "role",
      header: "Role",
      sortable: true,
      render: (item) => {
        const Icon = ROLE_ICON[item.role] || UserIcon
        return (
          <Badge className={`gap-1 ${ROLE_BADGE_CLASS[item.role] || "bg-gray-100 text-gray-800"}`}>
            <Icon className="h-3 w-3" />
            {ROLE_LABEL[item.role] || item.role}
          </Badge>
        )
      },
    },
    {
      key: "telegramId",
      header: "Telegram ID",
      render: (item) => (
        <span className={item.telegramId ? "font-mono text-xs" : "text-gray-400 dark:text-gray-500"}>
          {item.telegramId || "-"}
        </span>
      ),
    },
    {
      key: "phone",
      header: "Telepon",
      render: (item) => <span className="text-sm">{item.phone || "-"}</span>,
    },
    {
      key: "createdAt",
      header: "Tanggal Dibuat",
      sortable: true,
      render: (item) => <span className="text-xs text-gray-500 dark:text-gray-400">{formatDate(item.createdAt)}</span>,
    },
    {
      key: "aksi",
      header: "Aksi",
      className: "w-[100px]",
      render: (item) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openEditDialog(item) }} className="h-8 w-8 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400">
            <Edit className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setDeleteTarget(item) }} className="h-8 w-8 text-gray-400 hover:text-red-600 dark:hover:text-red-400">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Manajemen Pengguna</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Kelola akun pengguna sistem</p>
        </div>
        <Button onClick={openAddDialog} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Tambah Pengguna
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{users.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Pengguna</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-purple-500">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <Shield className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{adminCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Admin</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
              <Wrench className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{teknisiCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Teknisi</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-gray-400">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700">
              <Eye className="h-5 w-5 text-gray-600 dark:text-gray-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{viewerCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Viewer</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Cari nama atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        {search && (
          <Button variant="outline" size="sm" onClick={() => setSearch("")} className="h-9">
            Reset
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={users}
        isLoading={loading}
        emptyMessage="Tidak ada data pengguna ditemukan"
        pageSize={10}
      />

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm() }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Edit Pengguna" : "Tambah Pengguna"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Nama</Label>
              <Input placeholder="Nama lengkap" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" placeholder="email@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">
                      <span className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-purple-500" /> Admin
                      </span>
                    </SelectItem>
                    <SelectItem value="TEKNISI">
                      <span className="flex items-center gap-2">
                        <Wrench className="h-4 w-4 text-blue-500" /> Teknisi
                      </span>
                    </SelectItem>
                    <SelectItem value="VIEWER">
                      <span className="flex items-center gap-2">
                        <Eye className="h-4 w-4 text-gray-500" /> Viewer
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{editingUser ? "Password Baru (kosongkan jika tidak diubah)" : "Password"}</Label>
              <Input type="password" placeholder={editingUser ? "Kosongkan untuk tetap menggunakan password saat ini" : "Password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Telegram ID (opsional)</Label>
                <Input placeholder="ID Telegram" value={form.telegramId} onChange={(e) => setForm({ ...form, telegramId: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Telepon (opsional)</Label>
                <Input placeholder="Nomor telepon" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm() }}>Batal</Button>
              <Button onClick={handleSubmit} disabled={submitting}>{submitting ? "Menyimpan..." : "Simpan"}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}
        title="Hapus Pengguna"
        description={`Apakah Anda yakin ingin menghapus pengguna "${deleteTarget?.name}"? Tindakan ini akan menghapus akun dan data terkait secara permanen dan tidak dapat dibatalkan.`}
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={handleDelete}
        loading={deleteLoading}
      />
    </div>
  )
}
