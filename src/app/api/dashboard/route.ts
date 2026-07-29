import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const counts = await prisma.aC.groupBy({
      by: ["status"],
      _count: true,
      where: { isArchived: false },
    })

    const merahCount = counts.find(c => c.status === "MERAH")?._count || 0
    const kuningCount = counts.find(c => c.status === "KUNING")?._count || 0
    const hijauCount = counts.find(c => c.status === "HIJAU")?._count || 0
    const totalAC = merahCount + kuningCount + hijauCount

    const now = new Date()
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())
    const endOfWeek = new Date(startOfWeek)
    endOfWeek.setDate(startOfWeek.getDate() + 7)

    const maintenanceThisWeek = await prisma.jadwalMaintenance.count({
      where: {
        tanggalRencana: { gte: startOfWeek, lt: endOfWeek },
      },
    })

    const recentMaintenance = await prisma.maintenanceLog.findMany({
      where: { isArchived: false },
      orderBy: { tanggal: "desc" },
      take: 5,
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true } },
        technician: { select: { id: true, name: true } },
      },
    })

    const acByGedung = await prisma.aC.groupBy({
      by: ["gedungId"],
      _count: true,
      where: { isArchived: false },
    })

    const gedungIds = acByGedung.map(g => g.gedungId)
    const gedungData = await prisma.gedung.findMany({
      where: { id: { in: gedungIds } },
      select: { id: true, nama: true },
    })

    const gedungMap = new Map(gedungData.map(g => [g.id, g.nama]))
    const acByGedungResult = acByGedung.map(g => ({
      gedungId: g.gedungId,
      gedungNama: gedungMap.get(g.gedungId) || "Unknown",
      count: g._count,
    }))

    return NextResponse.json({
      totalAC,
      merahCount,
      kuningCount,
      hijauCount,
      maintenanceThisWeek,
      recentMaintenance,
      acByGedung: acByGedungResult,
    })
  } catch (error) {
    console.error("GET /api/dashboard error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
