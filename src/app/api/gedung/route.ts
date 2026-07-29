import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const gedungList = await prisma.gedung.findMany({
      include: {
        _count: { select: { ac: true } },
      },
      orderBy: { nama: "asc" },
    })
    return NextResponse.json(gedungList)
  } catch (error) {
    console.error("GET /api/gedung error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { nama, lokasi } = body

    if (!nama) {
      return NextResponse.json({ error: "Nama gedung wajib diisi" }, { status: 400 })
    }

    const existing = await prisma.gedung.findUnique({ where: { nama } })
    if (existing) {
      return NextResponse.json({ error: "Gedung dengan nama tersebut sudah ada" }, { status: 409 })
    }

    const gedung = await prisma.gedung.create({
      data: {
        nama,
        lokasi: lokasi || null,
      },
      include: {
        _count: { select: { ac: true } },
      },
    })

    return NextResponse.json(gedung, { status: 201 })
  } catch (error) {
    console.error("POST /api/gedung error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { id, nama, lokasi } = body

    if (!id || !nama) {
      return NextResponse.json({ error: "ID dan nama gedung wajib diisi" }, { status: 400 })
    }

    const existing = await prisma.gedung.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: "Gedung tidak ditemukan" }, { status: 404 })
    }

    const nameConflict = await prisma.gedung.findFirst({ where: { nama, id: { not: id } } })
    if (nameConflict) {
      return NextResponse.json({ error: "Nama gedung sudah digunakan" }, { status: 409 })
    }

    const updated = await prisma.gedung.update({
      where: { id },
      data: { nama, lokasi: lokasi || null },
      include: {
        _count: { select: { ac: true } },
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("PUT /api/gedung error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get("id")
    if (!id) return NextResponse.json({ error: "ID gedung wajib diisi" }, { status: 400 })

    const acCount = await prisma.aC.count({ where: { gedungId: id } })
    if (acCount > 0) {
      return NextResponse.json({ error: `Gedung tidak bisa dihapus karena memiliki ${acCount} unit AC. Pindahkan atau hapus AC terlebih dahulu.` }, { status: 400 })
    }

    await prisma.gedung.delete({ where: { id } })

    return NextResponse.json({ message: "Gedung berhasil dihapus" })
  } catch (error) {
    console.error("DELETE /api/gedung error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
