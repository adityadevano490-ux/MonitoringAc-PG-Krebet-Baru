import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { searchParams } = new URL(req.url)
    const acId = searchParams.get("acId")
    const technicianId = searchParams.get("technicianId")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const skip = (page - 1) * limit

    const where: Prisma.MaintenanceLogWhereInput = { isArchived: false }

    if (acId) where.acId = acId
    if (technicianId) where.technicianId = technicianId
    if (startDate || endDate) {
      where.tanggal = {}
      if (startDate) where.tanggal.gte = new Date(startDate)
      if (endDate) where.tanggal.lte = new Date(endDate)
    }

    const [data, total] = await Promise.all([
      prisma.maintenanceLog.findMany({
        where,
        include: {
          ac: { select: { id: true, kode: true, nama: true, ruangan: true, status: true } },
          technician: { select: { id: true, name: true, email: true } },
        },
        orderBy: { tanggal: "desc" },
        skip,
        take: limit,
      }),
      prisma.maintenanceLog.count({ where }),
    ])

    return NextResponse.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error("GET /api/maintenance error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN" && session.user.role !== "TEKNISI") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { acId, tanggal, technicianId, jenisPekerjaan, deskripsi, statusSetelah, fotoSebelum, fotoSesudah, durasiMenit, biaya } = body

    if (!acId || !jenisPekerjaan || !deskripsi) {
      return NextResponse.json({ error: "Missing required fields: acId, jenisPekerjaan, deskripsi" }, { status: 400 })
    }

    const ac = await prisma.aC.findUnique({ where: { id: acId } })
    if (!ac) return NextResponse.json({ error: "AC not found" }, { status: 404 })

    const log = await prisma.maintenanceLog.create({
      data: {
        acId,
        tanggal: tanggal ? new Date(tanggal) : undefined,
        technicianId: technicianId || session.user.id,
        jenisPekerjaan,
        deskripsi,
        statusSetelah: statusSetelah || ac.status,
        fotoSebelum: fotoSebelum || null,
        fotoSesudah: fotoSesudah || null,
        durasiMenit: durasiMenit ? parseInt(durasiMenit) : null,
        biaya: biaya ? parseFloat(biaya) : null,
      },
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true } },
        technician: { select: { id: true, name: true } },
      },
    })

    const nearestJadwal = await prisma.jadwalMaintenance.findFirst({
      where: { acId, status: "TERJADWAL" },
      orderBy: { tanggalRencana: "asc" },
    })
    if (nearestJadwal) {
      await prisma.jadwalMaintenance.update({
        where: { id: nearestJadwal.id },
        data: { status: "SELESAI" },
      })
    }

    if (statusSetelah && statusSetelah !== ac.status) {
      await prisma.aC.update({ where: { id: acId }, data: { status: statusSetelah } })

      await prisma.statusHistory.create({
        data: {
          acId,
          statusSebelum: ac.status,
          statusSesudah: statusSetelah,
          alasan: `Status berubah setelah maintenance: ${jenisPekerjaan}`,
          userId: session.user.id,
        },
      })
    }

    return NextResponse.json(log, { status: 201 })
  } catch (error) {
    console.error("POST /api/maintenance error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
