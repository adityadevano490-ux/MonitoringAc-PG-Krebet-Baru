import TelegramBot from "node-telegram-bot-api"
import { prisma } from "./prisma"

let bot: TelegramBot | null = null

export function getBot(): TelegramBot | null {
  return bot
}

function ensureBot(): TelegramBot | null {
  if (bot) return bot
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token || token === "") return null
  return new TelegramBot(token, { polling: false })
}

export function initTelegramBot(): TelegramBot | null {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token || token === "") {
    console.log("⚠️ TELEGRAM_BOT_TOKEN not configured, bot disabled")
    return null
  }

  const webhookUrl = process.env.TELEGRAM_WEBHOOK_URL
  if (webhookUrl) {
    bot = new TelegramBot(token, { webHook: { port: 443 } } as any)
  } else {
    bot = new TelegramBot(token, { polling: true })
  }

  setupCommands(bot)
  return bot
}

function setupCommands(bot: TelegramBot) {
  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id
    const telegramId = String(msg.from?.id)
    
    const user = await prisma.user.findFirst({ where: { telegramId } })
    if (user) {
      bot.sendMessage(chatId, `✅ Halo ${user.name}! Akun kamu sudah terdaftar.\nGunakan /help untuk melihat daftar perintah.`)
    } else {
      bot.sendMessage(chatId, `👋 Selamat datang! Akun Telegram kamu belum terdaftar di sistem.\nSilakan hubungi admin untuk mendaftarkan akun kamu.\n\nTelegram ID kamu: \`${telegramId}\``, { parse_mode: "Markdown" })
    }
  })

  bot.onText(/\/help/, (msg) => {
    const chatId = msg.chat.id
    const helpText = `*🤖 AC Monitoring Bot - Bantuan*

*/status* - Ringkasan semua AC
*/status [lokasi]* - Status AC di lokasi tertentu (GM, TUK, dll)
*/list merah|kuning|hijau* - Daftar AC berdasarkan status
*/selesai [id_ac]* - Tandai maintenance selesai
*/jadwal [id_ac]* - Lihat jadwal AC
*/jadwal hari-ini* - Jadwal maintenance hari ini
*/laporan bulan* - Laporan ringkas bulan ini
*/help* - Tampilkan bantuan ini`
    bot.sendMessage(chatId, helpText, { parse_mode: "Markdown" })
  })

  bot.onText(/\/status$/, async (msg) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return

    const counts = await prisma.aC.groupBy({ by: ["status"], _count: true })
    const r = counts.find(c => c.status === "MERAH")?._count || 0
    const k = counts.find(c => c.status === "KUNING")?._count || 0
    const h = counts.find(c => c.status === "HIJAU")?._count || 0
    const total = r + k + h

    bot.sendMessage(chatId, `📊 *Status AC Keseluruhan*\n\n🔴 Merah: ${r}\n🟡 Kuning: ${k}\n🟢 Hijau: ${h}\n📌 Total: ${total}`, { parse_mode: "Markdown" })
  })

  bot.onText(/\/status (\S+)/, async (msg, match) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return
    if (!match) return

    const lokasi = match[1]
    const acList = await prisma.aC.findMany({
      where: { gedung: { nama: { contains: lokasi } }, isArchived: false },
      include: { gedung: true },
    })

    if (acList.length === 0) {
      bot.sendMessage(chatId, `❌ Tidak ada AC di lokasi "${lokasi}"`)
      return
    }

    let text = `📊 *Status AC Lokasi: ${lokasi}*\n\n`
    for (const ac of acList) {
      const emoji = ac.status === "MERAH" ? "🔴" : ac.status === "KUNING" ? "🟡" : "🟢"
      text += `${emoji} *${ac.kode}* - ${ac.ruangan}\n`
    }
    bot.sendMessage(chatId, text, { parse_mode: "Markdown" })
  })

  bot.onText(/\/list (merah|kuning|hijau)/i, async (msg, match) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return
    if (!match) return

    const statusMap: Record<string, string> = { merah: "MERAH", kuning: "KUNING", hijau: "HIJAU" }
    const status = statusMap[match[1].toLowerCase()]
    const acList = await prisma.aC.findMany({
      where: { status: status as any, isArchived: false },
      include: { gedung: true, technician: true },
    })

    if (acList.length === 0) {
      bot.sendMessage(chatId, `✅ Tidak ada AC dengan status ${match[1]}`)
      return
    }

    const emoji = status === "MERAH" ? "🔴" : status === "KUNING" ? "🟡" : "🟢"
    let text = `*Daftar AC ${emoji} ${match[1].toUpperCase()} (${acList.length})*\n\n`
    for (const ac of acList) {
      text += `${emoji} \`${ac.kode}\` - ${ac.gedung.nama}, ${ac.ruangan} (Teknisi: ${ac.technician?.name || "-"})\n`
    }
    bot.sendMessage(chatId, text, { parse_mode: "Markdown" })
  })

  bot.onText(/\/selesai (\S+)$/, async (msg, match) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return
    if (!match) return

    const telegramId = String(msg.from?.id)
    const user = await prisma.user.findFirst({ where: { telegramId } })
    if (!user || (user.role !== "TEKNISI" && user.role !== "ADMIN")) {
      bot.sendMessage(chatId, "❌ Hanya teknisi/admin yang bisa menyelesaikan maintenance.")
      return
    }

    const ac = await prisma.aC.findFirst({
      where: { OR: [{ kode: match[1] }, { id: match[1] }], isArchived: false },
    })

    if (!ac) {
      bot.sendMessage(chatId, `❌ AC dengan kode/ID \`${match[1]}\` tidak ditemukan.`)
      return
    }

    const jadwal = await prisma.jadwalMaintenance.findFirst({
      where: { acId: ac.id, status: "TERJADWAL" },
      orderBy: { tanggalRencana: "asc" },
    })

    if (jadwal) {
      await prisma.jadwalMaintenance.update({
        where: { id: jadwal.id },
        data: { status: "SELESAI" },
      })
    }

    await prisma.maintenanceLog.create({
      data: {
        acId: ac.id,
        technicianId: user.id,
        jenisPekerjaan: "INSPEKSI",
        deskripsi: `Maintenance selesai via bot Telegram oleh ${user.name}`,
        statusSetelah: ac.status,
      },
    })

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "MAINTENANCE_SELESAI_BOT",
        entity: "AC",
        entityId: ac.id,
        detail: `Bot: ${user.name} menyelesaikan maintenance ${ac.kode}`,
      },
    })

    bot.sendMessage(chatId, `✅ Maintenance untuk *${ac.kode}* (${ac.ruangan}) telah dicatat selesai.\n\n📝 Teknisi: ${user.name}`, { parse_mode: "Markdown" })

    notifyChannel(`✅ *Maintenance Selesai*\n\nAC: *${ac.kode}* - ${ac.ruangan}\nTeknisi: ${user.name}\nDikerjakan via Telegram Bot`)
  })

  bot.onText(/\/jadwal (\S+)$/, async (msg, match) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return
    if (!match) return

    const ac = await prisma.aC.findFirst({ where: { OR: [{ kode: match[1] }, { id: match[1] }] } })
    if (!ac) { bot.sendMessage(chatId, `❌ AC \`${match[1]}\` tidak ditemukan.`); return }

    const jadwalList = await prisma.jadwalMaintenance.findMany({
      where: { acId: ac.id },
      orderBy: { tanggalRencana: "desc" },
      take: 5,
    })

    if (jadwalList.length === 0) { bot.sendMessage(chatId, `Belum ada jadwal untuk AC *${ac.kode}*`, { parse_mode: "Markdown" }); return }

    let text = `📅 *Jadwal ${ac.kode}*\n\n`
    for (const j of jadwalList) {
      const d = new Date(j.tanggalRencana).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
      const st = j.status === "TERJADWAL" ? "📋" : j.status === "SELESAI" ? "✅" : j.status === "DILEWATI" ? "❌" : "🔄"
      text += `${st} ${d} - ${j.status}\n`
    }
    bot.sendMessage(chatId, text, { parse_mode: "Markdown" })
  })

  bot.onText(/\/jadwal hari-ini/, async (msg) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const jadwalList = await prisma.jadwalMaintenance.findMany({
      where: { tanggalRencana: { gte: today, lt: tomorrow } },
      include: { ac: { include: { gedung: true } }, technician: true },
      orderBy: { tanggalRencana: "asc" },
    })

    if (jadwalList.length === 0) { bot.sendMessage(chatId, "✅ Tidak ada jadwal maintenance untuk hari ini."); return }

    let text = `📅 *Jadwal Maintenance Hari Ini*\n\n`
    for (const j of jadwalList) {
      text += `• *${j.ac.kode}* - ${j.ac.gedung.nama}, ${j.ac.ruangan}\n`
      text += `  Teknisi: ${j.technician?.name || "-"} | Status: ${j.status}\n\n`
    }
    bot.sendMessage(chatId, text, { parse_mode: "Markdown" })
  })

  bot.onText(/\/laporan bulan/, async (msg) => {
    const chatId = msg.chat.id
    if (!(await checkAuth(msg.from?.id, chatId, bot))) return

    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0)

    const counts = await prisma.aC.groupBy({ by: ["status"], _count: true, where: { isArchived: false } })
    const r = counts.find(c => c.status === "MERAH")?._count || 0
    const k = counts.find(c => c.status === "KUNING")?._count || 0
    const h = counts.find(c => c.status === "HIJAU")?._count || 0

    const maintenanceCount = await prisma.maintenanceLog.count({
      where: { tanggal: { gte: startOfMonth, lte: endOfMonth } },
    })

    const jadwalDone = await prisma.jadwalMaintenance.count({
      where: { status: "SELESAI", tanggalRencana: { gte: startOfMonth, lte: endOfMonth } },
    })

    const jadwalTotal = await prisma.jadwalMaintenance.count({
      where: { tanggalRencana: { gte: startOfMonth, lte: endOfMonth } },
    })

    const text = `📊 *Laporan Bulan ${now.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}*

🔴 AC Merah: ${r}
🟡 AC Kuning: ${k}
🟢 AC Hijau: ${h}
📌 Total AC: ${r + k + h}

🔧 Maintenance: ${maintenanceCount} log
📋 Jadwal: ${jadwalDone}/${jadwalTotal} selesai
📈 Completion: ${jadwalTotal > 0 ? Math.round((jadwalDone / jadwalTotal) * 100) : 0}%`

    bot.sendMessage(chatId, text, { parse_mode: "Markdown" })
  })
}

async function checkAuth(fromId: number | undefined, chatId: number, bot: TelegramBot): Promise<boolean> {
  if (!fromId) {
    bot.sendMessage(chatId, "❌ Tidak dapat memverifikasi identitas.")
    return false
  }
  const user = await prisma.user.findFirst({ where: { telegramId: String(fromId) } })
  if (!user) {
    bot.sendMessage(chatId, "❌ Akun Telegram kamu belum terdaftar. Hubungi admin.\nGunakan /start untuk melihat ID Telegram kamu.")
    return false
  }
  return true
}

export async function sendStatusChangeNotification(acKode: string, acNama: string, lokasi: string, statusBaru: string, teknisiNama: string, acId: string) {
  const b = ensureBot()
  if (!b) return
  try {
    const chatId = process.env.TELEGRAM_CHAT_ID_TEKNISI
    if (!chatId) return

    const emoji = statusBaru === "MERAH" ? "🚨" : statusBaru === "KUNING" ? "⚠️" : "✅"
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

    const text = `${emoji} *Status AC Berubah*

AC: *${acKode}* - ${acNama}
📍 Lokasi: ${lokasi}
Status Baru: ${statusBaru}
👨‍🔧 Teknisi: ${teknisiNama}
🔗 [Lihat Detail](${appUrl}/ac/${acId})`

    await b.sendMessage(chatId, text, { parse_mode: "Markdown" })
  } catch (error) {
    console.error("Failed to send telegram notification:", error)
  }
}

export async function sendMaintenanceReminder(acKode: string, acNama: string, lokasi: string, tanggal: Date, teknisiNama: string, acId: string, teknisiChatId?: string) {
  const b = ensureBot()
  if (!b) return
  try {
    const chatId = teknisiChatId || process.env.TELEGRAM_CHAT_ID_TEKNISI
    if (!chatId) return

    const d = new Date(tanggal).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

    const text = `⏰ *Reminder Maintenance*

AC: *${acKode}* - ${acNama}
📍 Lokasi: ${lokasi}
📅 Jadwal: ${d}
👨‍🔧 Teknisi: ${teknisiNama}
🔗 [Lihat Detail](${appUrl}/ac/${acId})`

    await b.sendMessage(chatId, text, { parse_mode: "Markdown" })
  } catch (error) {
    console.error("Failed to send reminder:", error)
  }
}

export async function sendDailySummary() {
  const b = ensureBot()
  if (!b) return
  try {
    const chatId = process.env.TELEGRAM_CHAT_ID_TEKNISI
    if (!chatId) return

    const counts = await prisma.aC.groupBy({ by: ["status"], _count: true, where: { isArchived: false } })
    const r = counts.find(c => c.status === "MERAH")?._count || 0
    const k = counts.find(c => c.status === "KUNING")?._count || 0
    const h = counts.find(c => c.status === "HIJAU")?._count || 0

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const jadwalHariIni = await prisma.jadwalMaintenance.count({
      where: { tanggalRencana: { gte: today, lt: tomorrow } },
    })

    const text = `☀️ *Daily Summary - ${today.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}*

🔴 Merah: ${r} | 🟡 Kuning: ${k} | 🟢 Hijau: ${h}
📅 Jadwal Hari Ini: ${jadwalHariIni} maintenance`

    await b.sendMessage(chatId, text, { parse_mode: "Markdown" })
  } catch (error) {
    console.error("Failed to send daily summary:", error)
  }
}

export async function notifyChannel(message: string) {
  const b = ensureBot()
  if (!b) return
  try {
    const chatId = process.env.TELEGRAM_CHAT_ID_TEKNISI
    if (!chatId) return
    await b.sendMessage(chatId, message, { parse_mode: "Markdown" })
  } catch (error) {
    console.error("Failed to notify channel:", error)
  }
}

export async function sendEskalasiNotification(acKode: string, acNama: string, lokasi: string, daysNoMaintenance: number) {
  const b = ensureBot()
  if (!b) return
  try {
    const chatId = process.env.TELEGRAM_CHAT_ID_ATASAN || process.env.TELEGRAM_CHAT_ID_TEKNISI
    if (!chatId) return

    const text = `🔴 *ESKALASI - AC Belum Dimaintenance*

AC: *${acKode}* - ${acNama}
📍 Lokasi: ${lokasi}
⚠️ ${daysNoMaintenance} hari tidak ada maintenance!`
    await b.sendMessage(chatId, text, { parse_mode: "Markdown" })
  } catch (error) {
    console.error("Failed to send escalation:", error)
  }
}
