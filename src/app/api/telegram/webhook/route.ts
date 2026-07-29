import { NextRequest, NextResponse } from "next/server"
import TelegramBot from "node-telegram-bot-api"

export async function POST(req: NextRequest) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return NextResponse.json({ error: "Bot not configured" }, { status: 500 })

  try {
    const body = await req.json()
    const bot = new TelegramBot(token)
    await bot.processUpdate(body)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("Webhook error:", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
