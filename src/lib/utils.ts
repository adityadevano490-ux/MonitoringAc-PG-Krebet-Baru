import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: Date | string, format: string = "dd MMM yyyy"): string {
  const d = new Date(date)
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function formatDateTime(date: Date | string): string {
  const d = new Date(date)
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function getStatusColor(status: string) {
  switch (status) {
    case "MERAH": return { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-400", dot: "bg-red-500", border: "border-red-500", badge: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" }
    case "KUNING": return { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-700 dark:text-yellow-400", dot: "bg-yellow-500", border: "border-yellow-500", badge: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300" }
    case "HIJAU": return { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-400", dot: "bg-green-500", border: "border-green-500", badge: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300" }
    default: return { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-700 dark:text-gray-400", dot: "bg-gray-500", border: "border-gray-500", badge: "bg-gray-100 text-gray-800" }
  }
}

export function getJadwalStatusColor(status: string) {
  switch (status) {
    case "TERJADWAL": return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300"
    case "SELESAI": return "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300"
    case "DILEWATI": return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
    case "DIRESCHEDULE": return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300"
    default: return "bg-gray-100 text-gray-800"
  }
}

export function getJenisPekerjaanLabel(jenis: string): string {
  const labels: Record<string, string> = {
    PEMBERSIHAN: "Pembersihan",
    PENGISIAN_FREON: "Pengisian Freon",
    GANTI_SPAREPART: "Ganti Sparepart",
    INSPEKSI: "Inspeksi",
    PERBAIKAN: "Perbaikan",
    LAINNYA: "Lainnya",
  }
  return labels[jenis] || jenis
}

export async function auditLog(userId: string, action: string, entity: string, entityId?: string, detail?: string) {
  const { prisma } = await import("@/lib/prisma")
  await prisma.auditLog.create({
    data: { userId, action, entity, entityId, detail }
  })
}
