import { NextRequest, NextResponse } from "next/server";
import TelegramBot from "node-telegram-bot-api";

export async function POST(req: NextRequest) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID_TEKNISI;

    if (!token || token === "") {
      return NextResponse.json(
        { error: "TELEGRAM_BOT_TOKEN belum dikonfigurasi" },
        { status: 400 },
      );
    }

    if (!chatId || chatId === "") {
      return NextResponse.json(
        { error: "TELEGRAM_CHAT_ID_TEKNISI belum dikonfigurasi" },
        { status: 400 },
      );
    }

    const bot = new TelegramBot(token, { polling: false });

    await bot.sendMessage(
      chatId,
      `✅ *Notifikasi Test Berhasil!*\n\nBot Telegram AC Monitoring sudah terhubung.\n⏰ ${new Date().toLocaleString("id-ID")}`,
      { parse_mode: "Markdown" },
    );

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
