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
    const status = searchParams.get("status")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const technicianId = searchParams.get("technicianId")

    const where: Prisma.JadwalMaintenanceWhereInput = {}

    if (acId) where.acId = acId
    if (status) where.status = status as any
    if (technicianId) where.technicianId = technicianId
    if (startDate || endDate) {
      where.tanggalRencana = {}
      if (startDate) where.tanggalRencana.gte = new Date(startDate)
      if (endDate) where.tanggalRencana.lte = new Date(endDate)
    }

    const data = await prisma.jadwalMaintenance.findMany({
      where,
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true, status: true } },
        technician: { select: { id: true, name: true } },
      },
      orderBy: { tanggalRencana: "asc" },
    })

    return NextResponse.json(data)
  } catch (error) {
    console.error("GET /api/jadwal error:", error)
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
    const { acId, tanggalRencana, technicianId, catatan } = body

    if (!acId || !tanggalRencana) {
      return NextResponse.json({ error: "Missing required fields: acId, tanggalRencana" }, { status: 400 })
    }

    const ac = await prisma.aC.findUnique({ where: { id: acId } })
    if (!ac) return NextResponse.json({ error: "AC not found" }, { status: 404 })

    const jadwal = await prisma.jadwalMaintenance.create({
      data: {
        acId,
        tanggalRencana: new Date(tanggalRencana),
        technicianId: technicianId || ac.technicianId || null,
        catatan: catatan || null,
        status: "TERJADWAL",
      },
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true } },
        technician: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(jadwal, { status: 201 })
  } catch (error) {
    console.error("POST /api/jadwal error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN" && session.user.role !== "TEKNISI") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { id, status, tanggalRencana, catatan } = body

    if (!id) return NextResponse.json({ error: "Missing required field: id" }, { status: 400 })

    const existing = await prisma.jadwalMaintenance.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: "Jadwal not found" }, { status: 404 })

    const updateData: any = {}
    if (status !== undefined) updateData.status = status
    if (tanggalRencana !== undefined) updateData.tanggalRencana = new Date(tanggalRencana)
    if (catatan !== undefined) updateData.catatan = catatan

    const jadwal = await prisma.jadwalMaintenance.update({
      where: { id },
      data: updateData,
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true } },
        technician: { select: { id: true, name: true } },
      },
    })

    return NextResponse.json(jadwal)
  } catch (error) {
    console.error("PUT /api/jadwal error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
