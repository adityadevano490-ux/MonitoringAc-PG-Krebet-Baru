import { NextRequest, NextResponse } from "next/server"
import { sendMaintenanceRemindersForTomorrow } from "@/lib/schedule"

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await sendMaintenanceRemindersForTomorrow()
  return NextResponse.json({ ok: true })
}
