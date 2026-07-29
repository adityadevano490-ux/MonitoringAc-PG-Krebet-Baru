import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { generateJadwalForAC } from "@/lib/schedule"
import { sendStatusChangeNotification } from "@/lib/telegram"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { id } = await params
    const ac = await prisma.aC.findUnique({
      where: { id },
      include: {
        gedung: true,
        technician: { select: { id: true, name: true, email: true, telegramId: true } },
        maintenanceLogs: {
          orderBy: { tanggal: "desc" },
          take: 10,
          include: { technician: { select: { id: true, name: true } } },
        },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { user: { select: { id: true, name: true } } },
        },
        jadwal: {
          where: { status: "TERJADWAL" },
          orderBy: { tanggalRencana: "asc" },
          take: 5,
          include: { technician: { select: { id: true, name: true } } },
        },
      },
    })

    if (!ac) return NextResponse.json({ error: "AC not found" }, { status: 404 })
    return NextResponse.json(ac)
  } catch (error) {
    console.error("GET /api/ac/[id] error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN" && session.user.role !== "TEKNISI") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const body = await req.json()
    const { kode, nama, merk, tipe, kapasitasPK, gedungId, ruangan, tanggalInstalasi, status, technicianId, catatan, foto } = body

    const existing = await prisma.aC.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: "AC not found" }, { status: 404 })

    if (kode && kode !== existing.kode) {
      const kodeExists = await prisma.aC.findUnique({ where: { kode } })
      if (kodeExists) return NextResponse.json({ error: "AC dengan kode tersebut sudah ada" }, { status: 409 })
    }

    const updateData: any = {}
    if (kode !== undefined) updateData.kode = kode
    if (nama !== undefined) updateData.nama = nama
    if (merk !== undefined) updateData.merk = merk
    if (tipe !== undefined) updateData.tipe = tipe
    if (kapasitasPK !== undefined) updateData.kapasitasPK = parseFloat(kapasitasPK) || null
    if (gedungId !== undefined) updateData.gedungId = gedungId
    if (ruangan !== undefined) updateData.ruangan = ruangan
    if (tanggalInstalasi !== undefined) updateData.tanggalInstalasi = tanggalInstalasi ? new Date(tanggalInstalasi) : null
    if (technicianId !== undefined) updateData.technicianId = technicianId || null
    if (catatan !== undefined) updateData.catatan = catatan
    if (foto !== undefined) updateData.foto = foto || null

    const statusChanged = status !== undefined && status !== existing.status

    if (status !== undefined) updateData.status = status

    const ac = await prisma.aC.update({
      where: { id },
      data: updateData,
      include: {
        gedung: true,
        technician: { select: { id: true, name: true, email: true, telegramId: true } },
      },
    })

    if (statusChanged) {
      await prisma.statusHistory.create({
        data: {
          acId: id,
          statusSebelum: existing.status,
          statusSesudah: status,
          alasan: body.alasan || "Status diperbarui",
          userId: session.user.id,
        },
      })

      await sendStatusChangeNotification(ac.kode, ac.nama, `${ac.gedung.nama}, ${ac.ruangan}`, status, ac.technician?.name || "Belum ditugaskan", ac.id)

      await generateJadwalForAC(id, status)
    }

    return NextResponse.json(ac)
  } catch (error) {
    console.error("PUT /api/ac/[id] error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { id } = await params
    const existing = await prisma.aC.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: "AC not found" }, { status: 404 })

    await prisma.aC.update({ where: { id }, data: { isArchived: true } })
    return NextResponse.json({ message: "AC archived successfully" })
  } catch (error) {
    console.error("DELETE /api/ac/[id] error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
