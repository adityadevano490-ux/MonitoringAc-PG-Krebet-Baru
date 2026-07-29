import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { id } = await params
    const log = await prisma.maintenanceLog.findUnique({
      where: { id },
      include: {
        ac: { select: { id: true, kode: true, nama: true, ruangan: true, status: true } },
        technician: { select: { id: true, name: true, email: true } },
      },
    })

    if (!log) return NextResponse.json({ error: "Maintenance log not found" }, { status: 404 })
    return NextResponse.json(log)
  } catch (error) {
    console.error("GET /api/maintenance/[id] error:", error)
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
    const existing = await prisma.maintenanceLog.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: "Maintenance log not found" }, { status: 404 })

    await prisma.maintenanceLog.update({ where: { id }, data: { isArchived: true } })
    return NextResponse.json({ message: "Maintenance log archived successfully" })
  } catch (error) {
    console.error("DELETE /api/maintenance/[id] error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
