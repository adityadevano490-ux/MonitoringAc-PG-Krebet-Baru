import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { generateJadwalForAC } from "@/lib/schedule"
import { Prisma } from "@prisma/client"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status")
    const gedungId = searchParams.get("gedungId")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const skip = (page - 1) * limit

    const where: Prisma.ACWhereInput = { isArchived: false }

    if (search) {
      where.OR = [
        { kode: { contains: search } },
        { nama: { contains: search } },
        { ruangan: { contains: search } },
      ]
    }

    if (status) where.status = status as any
    if (gedungId) where.gedungId = gedungId

    const [data, total] = await Promise.all([
      prisma.aC.findMany({
        where,
        include: {
          gedung: true,
          technician: { select: { id: true, name: true, email: true, telegramId: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.aC.count({ where }),
    ])

    return NextResponse.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) })
  } catch (error) {
    console.error("GET /api/ac error:", error)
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
    const { kode, nama, merk, tipe, kapasitasPK, gedungId, ruangan, tanggalInstalasi, technicianId, catatan, foto } = body

    if (!kode || !nama || !merk || !gedungId || !ruangan) {
      return NextResponse.json({ error: "Missing required fields: kode, nama, merk, gedungId, ruangan" }, { status: 400 })
    }

    const existing = await prisma.aC.findUnique({ where: { kode } })
    if (existing) {
      return NextResponse.json({ error: "AC dengan kode tersebut sudah ada" }, { status: 409 })
    }

    const ac = await prisma.aC.create({
      data: {
        kode,
        nama,
        merk,
        tipe: tipe || null,
        kapasitasPK: kapasitasPK ? parseFloat(kapasitasPK) : null,
        gedungId,
        ruangan,
        tanggalInstalasi: tanggalInstalasi ? new Date(tanggalInstalasi) : null,
        technicianId: technicianId || null,
        catatan: catatan || null,
        foto: foto || null,
        status: "HIJAU",
      },
      include: {
        gedung: true,
        technician: { select: { id: true, name: true, email: true, telegramId: true } },
      },
    })

    if (technicianId) {
      await generateJadwalForAC(ac.id, "HIJAU")
    }

    return NextResponse.json(ac, { status: 201 })
  } catch (error) {
    console.error("POST /api/ac error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
