import { initTelegramBot, sendDailySummary } from "./telegram"
import { sendMaintenanceRemindersForTomorrow } from "./schedule"
import { checkOverdueMaintenance } from "./schedule"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  console.log("Starting Telegram Bot...")

  const bot = initTelegramBot()

  if (!bot) {
    console.log("Bot not started. Set TELEGRAM_BOT_TOKEN in .env")
    return
  }

  console.log("Telegram Bot started in polling mode")

  const checkDailySummary = () => {
    const now = new Date()
    if (now.getHours() === 8 && now.getMinutes() === 0) {
      sendDailySummary()
    }
  }

  setInterval(() => {
    checkDailySummary()
    checkOverdueMaintenance()
  }, 60000)

  const checkReminders = () => {
    const now = new Date()
    if (now.getHours() === 9 && now.getMinutes() === 0) {
      sendMaintenanceRemindersForTomorrow()
    }
  }
  setInterval(checkReminders, 60000)

  console.log("Scheduled tasks running...")
  console.log("   - Daily summary: 08:00 WIB")
  console.log("   - H-1 reminders: 09:00 WIB")
  console.log("   - Overdue check: every hour")
}

main().catch(console.error)
