import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

const LOKASI_LIST = [
  "GM", "TUK", "SDM", "QC", "Tanaman",
  "Instalasi 1", "Instalasi 2", "Pabrik 1", "Pabrik 2",
]

async function main() {
  const passwordHash = await bcrypt.hash("password", 10)

  const admin = await prisma.user.upsert({
    where: { email: "admin@test.com" },
    update: {},
    create: { name: "Admin Utama", email: "admin@test.com", passwordHash, role: "ADMIN", phone: "08111111111" },
  })

  const teknisi = await prisma.user.upsert({
    where: { email: "teknisi@test.com" },
    update: {},
    create: { name: "Budi Teknisi", email: "teknisi@test.com", passwordHash, role: "TEKNISI", phone: "08222222222" },
  })

  const viewer = await prisma.user.upsert({
    where: { email: "viewer@test.com" },
    update: {},
    create: { name: "Charlie Viewer", email: "viewer@test.com", passwordHash, role: "VIEWER", phone: "08333333333" },
  })

  // Seed 9 gedung dari daftar lokasi
  const gedungMap: Record<string, string> = {}
  for (const lokasi of LOKASI_LIST) {
    const g = await prisma.gedung.upsert({
      where: { nama: lokasi },
      update: {},
      create: { nama: lokasi, lokasi },
    })
    gedungMap[lokasi] = g.id
  }

  const acList = [
    { kode: "AC-GM-01", nama: "AC Lobby GM", merk: "Daikin", tipe: "Split", kapasitasPK: 2, ruangan: "Lobby", gedungId: gedungMap["GM"], status: "HIJAU" },
    { kode: "AC-GM-02", nama: "AC Meeting GM", merk: "Panasonic", tipe: "Cassette", kapasitasPK: 2.5, ruangan: "Meeting Room", gedungId: gedungMap["GM"], status: "HIJAU" },
    { kode: "AC-TUK-01", nama: "AC Workshop TUK", merk: "Daikin", tipe: "Split", kapasitasPK: 1.5, ruangan: "Workshop A", gedungId: gedungMap["TUK"], status: "KUNING" },
    { kode: "AC-TUK-02", nama: "AC Office TUK", merk: "LG", tipe: "Split", kapasitasPK: 1, ruangan: "Office", gedungId: gedungMap["TUK"], status: "HIJAU" },
    { kode: "AC-SDM-01", nama: "AC HR Office", merk: "Mitsubishi", tipe: "Cassette", kapasitasPK: 3, ruangan: "HR Room", gedungId: gedungMap["SDM"], status: "MERAH" },
    { kode: "AC-QC-01", nama: "AC Lab QC", merk: "Daikin", tipe: "Split", kapasitasPK: 1, ruangan: "Lab", gedungId: gedungMap["QC"], status: "HIJAU" },
    { kode: "AC-TNM-01", nama: "AC Control Room", merk: "Sharp", tipe: "Standing", kapasitasPK: 2, ruangan: "Control Room", gedungId: gedungMap["Tanaman"], status: "HIJAU" },
    { kode: "AC-INS1-01", nama: "AC Instalasi 1", merk: "Panasonic", tipe: "Split", kapasitasPK: 1.5, ruangan: "Area Instalasi", gedungId: gedungMap["Instalasi 1"], status: "KUNING" },
    { kode: "AC-INS2-01", nama: "AC Instalasi 2", merk: "LG", tipe: "Split", kapasitasPK: 1.5, ruangan: "Area Instalasi", gedungId: gedungMap["Instalasi 2"], status: "HIJAU" },
    { kode: "AC-PBK1-01", nama: "AC Pabrik 1", merk: "Mitsubishi", tipe: "Duct", kapasitasPK: 5, ruangan: "Production Floor", gedungId: gedungMap["Pabrik 1"], status: "HIJAU" },
  ]

  const createdACs: { id: string; kode: string }[] = []
  for (const ac of acList) {
    const created = await prisma.aC.upsert({
      where: { kode: ac.kode },
      update: {},
      create: {
        kode: ac.kode, nama: ac.nama, merk: ac.merk, tipe: ac.tipe,
        kapasitasPK: ac.kapasitasPK, gedungId: ac.gedungId,
        ruangan: ac.ruangan, status: ac.status,
        technicianId: teknisi.id, tanggalInstalasi: new Date("2024-01-15"),
      },
    })
    createdACs.push({ id: created.id, kode: created.kode })
  }

  const findAC = (kode: string) => createdACs.find((a) => a.kode === kode)!.id

  const logEntries = [
    { acId: findAC("AC-GM-01"), deskripsi: "Pembersihan rutin filter dan evaporator", jenisPekerjaan: "PEMBERSIHAN", statusSetelah: "HIJAU", durasiMenit: 45, biaya: 150000 },
    { acId: findAC("AC-TUK-01"), deskripsi: "Pengisian freon R32, tekanan rendah", jenisPekerjaan: "PENGISIAN_FREON", statusSetelah: "KUNING", durasiMenit: 60, biaya: 350000 },
    { acId: findAC("AC-SDM-01"), deskripsi: "Kompresor tidak menyala, perlu penggantian", jenisPekerjaan: "INSPEKSI", statusSetelah: "MERAH", durasiMenit: 30, biaya: 0 },
    { acId: findAC("AC-INS1-01"), deskripsi: "Pembersihan unit indoor dan outdoor", jenisPekerjaan: "PEMBERSIHAN", statusSetelah: "KUNING", durasiMenit: 50, biaya: 200000 },
    { acId: findAC("AC-QC-01"), deskripsi: "Inspeksi rutin, semua normal", jenisPekerjaan: "INSPEKSI", statusSetelah: "HIJAU", durasiMenit: 20, biaya: 100000 },
  ]

  const logDates = [new Date("2026-07-20"), new Date("2026-07-21"), new Date("2026-07-22"), new Date("2026-07-23"), new Date("2026-07-24")]
  for (let i = 0; i < logEntries.length; i++) {
    await prisma.maintenanceLog.create({ data: { ...logEntries[i], technicianId: teknisi.id, tanggal: logDates[i] } })
  }

  const jadwalEntries = [
    { acId: findAC("AC-GM-01"), tanggalRencana: new Date("2026-08-01"), status: "TERJADWAL", catatan: "Maintenance bulanan" },
    { acId: findAC("AC-TUK-02"), tanggalRencana: new Date("2026-08-05"), status: "TERJADWAL", catatan: "Cek kebisingan unit" },
    { acId: findAC("AC-PBK1-01"), tanggalRencana: new Date("2026-08-10"), status: "TERJADWAL", catatan: "Maintenance duct system" },
    { acId: findAC("AC-SDM-01"), tanggalRencana: new Date("2026-07-27"), status: "DILEWATI", catatan: "Ganti kompresor (urgent)" },
    { acId: findAC("AC-QC-01"), tanggalRencana: new Date("2026-07-25"), status: "SELESAI", catatan: "Sudah dibersihkan dan dicek" },
  ]

  for (const jadwal of jadwalEntries) {
    await prisma.jadwalMaintenance.create({ data: { ...jadwal, technicianId: teknisi.id } })
  }

  console.log("Seed completed successfully")
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(async () => { await prisma.$disconnect() })
