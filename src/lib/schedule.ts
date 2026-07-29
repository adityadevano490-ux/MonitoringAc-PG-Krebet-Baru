import { prisma } from "./prisma"

export async function generateJadwalForAC(acId: string, status: string) {
  const settings = await prisma.setting.findMany()
  const getSetting = (key: string) => settings.find(s => s.key === key)?.value

  const frekuensiMerah = parseInt(getSetting("frekuensi_merah") || "3")
  const frekuensiKuning = parseInt(getSetting("frekuensi_kuning") || "2")
  const frekuensiHijau = parseInt(getSetting("frekuensi_hijau") || "1")

  let frekuensi: number
  let intervalDays: number

  switch (status) {
    case "MERAH":
      frekuensi = frekuensiMerah
      intervalDays = Math.floor(30 / frekuensiMerah)
      break
    case "KUNING":
      frekuensi = frekuensiKuning
      intervalDays = Math.floor(30 / frekuensiKuning)
      break
    case "HIJAU":
    default:
      frekuensi = frekuensiHijau
      intervalDays = Math.floor(30 / frekuensiHijau)
      break
  }

  // Delete existing unfinished schedules
  await prisma.jadwalMaintenance.deleteMany({
    where: { acId, status: "TERJADWAL" },
  })

  // Check if there are any existing schedules for this month
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const existingCount = await prisma.jadwalMaintenance.count({
    where: { acId, tanggalRencana: { gte: startOfMonth } },
  })

  if (existingCount >= frekuensi) return

  const remaining = frekuensi - existingCount
  const ac = await prisma.aC.findUnique({ where: { id: acId } })

  for (let i = 0; i < remaining; i++) {
    const scheduleDate = new Date()
    scheduleDate.setDate(scheduleDate.getDate() + (i + 1) * intervalDays)

    await prisma.jadwalMaintenance.create({
      data: {
        acId,
        tanggalRencana: scheduleDate,
        technicianId: ac?.technicianId || null,
        status: "TERJADWAL",
      },
    })
  }
}

export async function regenerateAllSchedules() {
  const acList = await prisma.aC.findMany({ where: { isArchived: false } })
  for (const ac of acList) {
    await generateJadwalForAC(ac.id, ac.status)
  }
}

export async function checkOverdueMaintenance() {
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const merahAC = await prisma.aC.findMany({
    where: { status: "MERAH", isArchived: false },
    include: { maintenanceLogs: { orderBy: { tanggal: "desc" }, take: 1 }, technician: true },
  })

  for (const ac of merahAC) {
    const lastMaintenance = ac.maintenanceLogs[0]
    if (!lastMaintenance || new Date(lastMaintenance.tanggal) < sevenDaysAgo) {
      const daysSince = lastMaintenance
        ? Math.floor((Date.now() - new Date(lastMaintenance.tanggal).getTime()) / (1000 * 60 * 60 * 24))
        : 999
      // Trigger escalation - imported dynamically to avoid circular deps
      const { sendEskalasiNotification } = await import("./telegram")
      await sendEskalasiNotification(ac.kode, ac.nama, `${ac.ruangan}`, daysSince)
    }
  }
}

export async function sendMaintenanceRemindersForTomorrow() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  const dayAfter = new Date(tomorrow)
  dayAfter.setDate(dayAfter.getDate() + 1)

  const jadwalList = await prisma.jadwalMaintenance.findMany({
    where: { tanggalRencana: { gte: tomorrow, lt: dayAfter }, status: "TERJADWAL" },
    include: { ac: { include: { technician: true } } },
  })

  const { sendMaintenanceReminder } = await import("./telegram")
  for (const j of jadwalList) {
    const techTelegramId = j.ac.technician?.telegramId
    await sendMaintenanceReminder(
      j.ac.kode,
      j.ac.nama,
      j.ac.ruangan,
      j.tanggalRencana,
      j.ac.technician?.name || "-",
      j.ac.id,
      techTelegramId || undefined
    )
  }
}
