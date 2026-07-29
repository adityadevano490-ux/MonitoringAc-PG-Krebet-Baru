"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import { Settings, Save, Bot, BellRing, RotateCcw, Clock, CalendarDays, Wrench, Check, Eye, EyeOff } from "lucide-react"

type SettingsMap = Record<string, string>

export default function PengaturanPage() {
  const { data: session } = useSession()

  const [settings, setSettings] = useState<SettingsMap>({})
  const [loading, setLoading] = useState(true)

  const [frekuensiMerah, setFrekuensiMerah] = useState("3")
  const [frekuensiKuning, setFrekuensiKuning] = useState("2")
  const [frekuensiHijau, setFrekuensiHijau] = useState("1")
  const [savingFrekuensi, setSavingFrekuensi] = useState(false)
  const [regenerating, setRegenerating] = useState(false)

  const [botToken, setBotToken] = useState("")
  const [chatIdTeknisi, setChatIdTeknisi] = useState("")
  const [chatIdAtasan, setChatIdAtasan] = useState("")
  const [showToken, setShowToken] = useState(false)
  const [savingTelegram, setSavingTelegram] = useState(false)
  const [testingNotif, setTestingNotif] = useState(false)

  const [profileName, setProfileName] = useState("")
  const [profilePassword, setProfilePassword] = useState("")
  const [profilePasswordConfirm, setProfilePasswordConfirm] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)

  const userId = session?.user?.id

  useEffect(() => {
    fetchSettings()
  }, [])

  useEffect(() => {
    if (session?.user) {
      setProfileName(session.user.name || "")
    }
  }, [session])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/settings")
      const data: SettingsMap = await res.json()
      setSettings(data)
      setFrekuensiMerah(data.FREKUENSI_MERAH || "3")
      setFrekuensiKuning(data.FREKUENSI_KUNING || "2")
      setFrekuensiHijau(data.FREKUENSI_HIJAU || "1")
      setBotToken(data.TELEGRAM_BOT_TOKEN || "")
      setChatIdTeknisi(data.TELEGRAM_CHAT_ID_TEKNISI || "")
      setChatIdAtasan(data.TELEGRAM_CHAT_ID_ATASAN || "")
    } catch {
      toast.error("Gagal memuat pengaturan")
    } finally {
      setLoading(false)
    }
  }

  const saveFrekuensi = async () => {
    setSavingFrekuensi(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([
          { key: "FREKUENSI_MERAH", value: frekuensiMerah },
          { key: "FREKUENSI_KUNING", value: frekuensiKuning },
          { key: "FREKUENSI_HIJAU", value: frekuensiHijau },
        ]),
      })
      if (!res.ok) throw new Error()
      toast.success("Frekuensi maintenance berhasil disimpan")
    } catch {
      toast.error("Gagal menyimpan frekuensi maintenance")
    } finally {
      setSavingFrekuensi(false)
    }
  }

  const regenerateJadwal = async () => {
    setRegenerating(true)
    try {
      const res = await fetch("/api/jadwal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REGENERATE" }),
      })
      if (!res.ok) throw new Error()
      toast.success("Jadwal maintenance berhasil diregenerasi")
    } catch {
      toast.error("Gagal meregenerasi jadwal. Pastikan fitur regenerate tersedia di backend.")
    } finally {
      setRegenerating(false)
    }
  }

  const saveTelegram = async () => {
    setSavingTelegram(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify([
          { key: "TELEGRAM_BOT_TOKEN", value: botToken },
          { key: "TELEGRAM_CHAT_ID_TEKNISI", value: chatIdTeknisi },
          { key: "TELEGRAM_CHAT_ID_ATASAN", value: chatIdAtasan },
        ]),
      })
      if (!res.ok) throw new Error()
      toast.success("Pengaturan Telegram berhasil disimpan")
    } catch {
      toast.error("Gagal menyimpan pengaturan Telegram")
    } finally {
      setSavingTelegram(false)
    }
  }

  const testNotification = async () => {
    setTestingNotif(true)
    try {
      const body: Record<string, string> = {}
      if (chatIdTeknisi) body.chatId = chatIdTeknisi
      const res = await fetch("/api/telegram/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal mengirim")
      }
      toast.success("Notifikasi test berhasil dikirim")
    } catch (e: any) {
      toast.error(e.message || "Gagal mengirim notifikasi test. Periksa konfigurasi bot.")
    } finally {
      setTestingNotif(false)
    }
  }

  const saveProfile = async () => {
    if (!userId) return

    if (profilePassword && profilePassword !== profilePasswordConfirm) {
      toast.error("Password dan konfirmasi password tidak cocok")
      return
    }

    setSavingProfile(true)
    try {
      const body: Record<string, string> = { name: profileName }
      if (profilePassword) body.password = profilePassword

      const res = await fetch(`/api/users/${userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Gagal menyimpan profil")
      }
      toast.success("Profil berhasil diperbarui")
      setProfilePassword("")
      setProfilePasswordConfirm("")
    } catch (err: any) {
      toast.error(err.message || "Gagal menyimpan profil")
    } finally {
      setSavingProfile(false)
    }
  }

  const isBotActive = botToken && botToken.length > 20

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Pengaturan</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Konfigurasi sistem dan preferensi</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-500" />
            Frekuensi Maintenance
          </CardTitle>
          <CardDescription>Atur berapa kali maintenance wajib per bulan untuk setiap status AC.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-3 gap-6">
            <div className="space-y-2 rounded-lg border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20 p-4">
              <Label className="flex items-center gap-1.5 text-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500 inline-block" />
                AC Merah
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="1"
                  max="30"
                  value={frekuensiMerah}
                  onChange={(e) => setFrekuensiMerah(e.target.value)}
                  className="w-20 h-9 text-center"
                />
                <span className="text-sm text-gray-500 dark:text-gray-400">kali per bulan</span>
              </div>
            </div>
            <div className="space-y-2 rounded-lg border border-yellow-200 dark:border-yellow-800 bg-yellow-50/50 dark:bg-yellow-950/20 p-4">
              <Label className="flex items-center gap-1.5 text-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-yellow-500 inline-block" />
                AC Kuning
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="1"
                  max="30"
                  value={frekuensiKuning}
                  onChange={(e) => setFrekuensiKuning(e.target.value)}
                  className="w-20 h-9 text-center"
                />
                <span className="text-sm text-gray-500 dark:text-gray-400">kali per bulan</span>
              </div>
            </div>
            <div className="space-y-2 rounded-lg border border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20 p-4">
              <Label className="flex items-center gap-1.5 text-sm">
                <span className="h-2.5 w-2.5 rounded-full bg-green-500 inline-block" />
                AC Hijau
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min="1"
                  max="30"
                  value={frekuensiHijau}
                  onChange={(e) => setFrekuensiHijau(e.target.value)}
                  className="w-20 h-9 text-center"
                />
                <span className="text-sm text-gray-500 dark:text-gray-400">kali per bulan</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={saveFrekuensi} disabled={savingFrekuensi} className="gap-1.5">
              <Save className="h-4 w-4" />
              {savingFrekuensi ? "Menyimpan..." : "Simpan Frekuensi"}
            </Button>
            <Button variant="outline" onClick={regenerateJadwal} disabled={regenerating} className="gap-1.5">
              <RotateCcw className="h-4 w-4" />
              {regenerating ? "Meregenerasi..." : "Regenerasi Jadwal"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bot className="h-4 w-4 text-blue-500" />
            Integrasi Telegram
          </CardTitle>
          <CardDescription>Konfigurasi bot Telegram untuk notifikasi otomatis.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5" /> Bot Token
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={showToken ? "text" : "password"}
                    placeholder="123456:ABC-DEF1234ghI..."
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Chat ID Teknisi</Label>
                <Input placeholder="-1001234567890" value={chatIdTeknisi} onChange={(e) => setChatIdTeknisi(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Chat ID Atasan</Label>
                <Input placeholder="-1001234567890" value={chatIdAtasan} onChange={(e) => setChatIdAtasan(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 p-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
            <span className="text-sm text-gray-600 dark:text-gray-300">Status Bot:</span>
            <span className={`flex items-center gap-1.5 text-sm font-medium ${isBotActive ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"}`}>
              <span className={`h-2.5 w-2.5 rounded-full ${isBotActive ? "bg-green-500" : "bg-gray-400"}`} />
              {isBotActive ? "Aktif" : "Tidak Aktif"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={saveTelegram} disabled={savingTelegram} className="gap-1.5">
              <Save className="h-4 w-4" />
              {savingTelegram ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
            <Button variant="outline" onClick={testNotification} disabled={testingNotif} className="gap-1.5">
              <BellRing className="h-4 w-4" />
              {testingNotif ? "Mengirim..." : "Tes Notifikasi"}
            </Button>
          </div>

          <Separator />

          <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-4">
            <h4 className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-1.5">
              <Bot className="h-4 w-4" />
              Cara Menautkan Akun Telegram
            </h4>
            <ol className="list-decimal list-inside space-y-1 text-xs text-blue-700 dark:text-blue-400">
              <li>Buka Telegram dan cari bot: <code className="px-1 py-0.5 rounded bg-blue-200 dark:bg-blue-900/50 font-mono text-xs">@MonitoringACBot</code></li>
              <li>Kirim perintah <code className="px-1 py-0.5 rounded bg-blue-200 dark:bg-blue-900/50 font-mono text-xs">/start</code> ke bot</li>
              <li>Bot akan mengirimkan Telegram ID Anda</li>
              <li>Masukkan Telegram ID tersebut di halaman profil Anda melalui menu Edit Pengguna</li>
              <li>Mulai menerima notifikasi jadwal maintenance melalui Telegram</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4 text-blue-500" />
            Profil Saya
          </CardTitle>
          <CardDescription>Perbarui informasi profil akun Anda.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nama</Label>
            <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Nama lengkap" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input value={session?.user?.email || ""} readOnly className="bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed" />
          </div>
          <div className="space-y-1.5">
            <Label>Password Baru</Label>
            <Input type="password" value={profilePassword} onChange={(e) => setProfilePassword(e.target.value)} placeholder="Kosongkan jika tidak ingin mengubah password" />
          </div>
          <div className="space-y-1.5">
            <Label>Konfirmasi Password</Label>
            <Input type="password" value={profilePasswordConfirm} onChange={(e) => setProfilePasswordConfirm(e.target.value)} placeholder="Konfirmasi password baru" />
          </div>
          {session?.user && "telegramId" in session.user && session.user.telegramId ? (
            <div className="space-y-1.5">
              <Label>Telegram ID</Label>
              <Input value={session.user.telegramId as string} readOnly className="bg-gray-50 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 cursor-not-allowed font-mono" />
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 p-3">
              <p className="text-xs text-amber-700 dark:text-amber-400">
                Kirim <code className="px-1 py-0.5 rounded bg-amber-200 dark:bg-amber-900/50 font-mono">/start</code> ke bot Telegram untuk mendapatkan ID Telegram Anda.
              </p>
            </div>
          )}
          <div className="pt-2">
            <Button onClick={saveProfile} disabled={savingProfile} className="gap-1.5">
              <Save className="h-4 w-4" />
              {savingProfile ? "Menyimpan..." : "Simpan Profil"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
