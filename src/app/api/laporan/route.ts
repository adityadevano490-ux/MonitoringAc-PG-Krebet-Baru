import { NextRequest, NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get("type") || "json"
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const gedungId = searchParams.get("gedungId")
    const status = searchParams.get("status")

    const acWhere: Prisma.ACWhereInput = { isArchived: false }
    if (gedungId) acWhere.gedungId = gedungId
    if (status) acWhere.status = status as any

    const acList = await prisma.aC.findMany({
      where: acWhere,
      include: {
        gedung: { select: { nama: true } },
        technician: { select: { name: true } },
        maintenanceLogs: {
          where: {
            ...(startDate || endDate ? {
              tanggal: {
                ...(startDate ? { gte: new Date(startDate) } : {}),
                ...(endDate ? { lte: new Date(endDate) } : {}),
              },
            } : {}),
          },
          include: {
            technician: { select: { name: true } },
          },
          orderBy: { tanggal: "desc" },
        },
      },
      orderBy: { kode: "asc" },
    })

    const data = acList.map(ac => ({
      kode: ac.kode,
      nama: ac.nama,
      gedung: ac.gedung.nama,
      ruangan: ac.ruangan,
      status: ac.status,
      teknisi: ac.technician?.name || "-",
      maintenanceCount: ac.maintenanceLogs.length,
      maintenanceLogs: ac.maintenanceLogs.map(log => ({
        tanggal: log.tanggal,
        jenisPekerjaan: log.jenisPekerjaan,
        deskripsi: log.deskripsi,
        teknisi: log.technician?.name || "-",
      })),
    }))

    if (type === "json") {
      return NextResponse.json(data)
    }

    if (type === "pdf") {
      const { jsPDF } = await import("jspdf")
      const { default: autoTable } = await import("jspdf-autotable")

      const doc = new jsPDF({ orientation: "landscape" })
      doc.setFontSize(16)
      doc.text("Laporan Maintenance AC", 14, 20)
      doc.setFontSize(10)

      if (startDate || endDate) {
        const range = []
        if (startDate) range.push(`Dari: ${startDate}`)
        if (endDate) range.push(`Sampai: ${endDate}`)
        doc.text(range.join(" "), 14, 28)
      }

      const rows = data.map((ac) => [
        ac.kode,
        ac.nama,
        ac.gedung,
        ac.ruangan,
        ac.status,
        ac.teknisi,
        String(ac.maintenanceCount),
      ])

      autoTable(doc, {
        startY: startDate || endDate ? 34 : 28,
        head: [["Kode", "Nama", "Gedung", "Ruangan", "Status", "Teknisi", "Jml Maintenance"]],
        body: rows,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [41, 128, 185] },
      })

      const pdfBuffer = Buffer.from(doc.output("arraybuffer"))

      return new NextResponse(pdfBuffer, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename=laporan-ac.pdf`,
        },
      })
    }

    if (type === "excel") {
      const ExcelJS = await import("exceljs")
      const workbook = new ExcelJS.Workbook()
      const sheet = workbook.addWorksheet("Laporan AC")

      sheet.columns = [
        { header: "Kode", key: "kode", width: 12 },
        { header: "Nama", key: "nama", width: 20 },
        { header: "Gedung", key: "gedung", width: 15 },
        { header: "Ruangan", key: "ruangan", width: 15 },
        { header: "Status", key: "status", width: 10 },
        { header: "Teknisi", key: "teknisi", width: 20 },
        { header: "Jml Maintenance", key: "maintenanceCount", width: 15 },
      ]

      data.forEach((ac) => {
        sheet.addRow({
          kode: ac.kode,
          nama: ac.nama,
          gedung: ac.gedung,
          ruangan: ac.ruangan,
          status: ac.status,
          teknisi: ac.teknisi,
          maintenanceCount: ac.maintenanceCount,
        })
      })

      sheet.getRow(1).font = { bold: true }
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF2980B9" },
      }
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }

      const excelBuffer = await workbook.xlsx.writeBuffer()

      return new NextResponse(excelBuffer, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename=laporan-ac.xlsx`,
        },
      })
    }

    return NextResponse.json({ error: "Invalid type. Use: json, pdf, or excel" }, { status: 400 })
  } catch (error) {
    console.error("GET /api/laporan error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
