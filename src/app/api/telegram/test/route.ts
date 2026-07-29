import { NextRequest, NextResponse } from "next/server"
import TelegramBot from "node-telegram-bot-api"

export async function POST(req: NextRequest) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN
    if (!token || token === "") {
      return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN belum dikonfigurasi di .env" }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const chatId = body.chatId || process.env.TELEGRAM_CHAT_ID_TEKNISI

    if (!chatId || chatId === "") {
      return NextResponse.json({
        error: "Chat ID belum diisi. Isi TELEGRAM_CHAT_ID_TEKNISI di .env atau masukkan Chat ID manual.",
        needChatId: true,
      }, { status: 400 })
    }

    const bot = new TelegramBot(token, { polling: false })

    await bot.sendMessage(
      chatId,
      `✅ *Notifikasi Test Berhasil!*\n\nBot Telegram AC Monitoring sudah terhubung.\n⏰ ${new Date().toLocaleString("id-ID")}`,
      { parse_mode: "Markdown" }
    )

    return NextResponse.json({ ok: true, message: "Notifikasi test berhasil dikirim" })
  } catch (error: any) {
    console.error("Telegram test notification error:", error.message)
    return NextResponse.json({ error: error.message || "Gagal mengirim notifikasi" }, { status: 500 })
  }
}
