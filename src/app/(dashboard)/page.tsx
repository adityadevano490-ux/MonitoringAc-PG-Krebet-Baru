"use client"

import { useDashboard } from "@/hooks/use-dashboard"
import { StatCard } from "@/components/dashboard/stat-card"
import { StatusBadge } from "@/components/ac/status-badge"
import { DataTable, type Column } from "@/components/dashboard/data-table"
import { Skeleton } from "@/components/ui/skeleton"
import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { AirVent, AlertTriangle, AlertCircle, CheckCircle, Calendar, Building2, Wrench } from "lucide-react"
import { getStatusColor, formatDate, getJenisPekerjaanLabel } from "@/lib/utils"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts"

const CARD_CLASS = "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6"

const PIE_COLORS = ["#ef4444", "#eab308", "#22c55e"]

export default function DashboardPage() {
  const { stats, loading } = useDashboard()
  const { data: session } = useSession()
  const router = useRouter()

  const pieData = stats
    ? [
        { name: "Merah", value: stats.merahCount },
        { name: "Kuning", value: stats.kuningCount },
        { name: "Hijau", value: stats.hijauCount },
      ]
    : []

  const statusBreakdown = stats && stats.totalAC > 0
    ? [
        { label: "Merah", count: stats.merahCount, color: "bg-red-500", textColor: "text-red-600" },
        { label: "Kuning", count: stats.kuningCount, color: "bg-yellow-500", textColor: "text-yellow-600" },
        { label: "Hijau", count: stats.hijauCount, color: "bg-green-500", textColor: "text-green-600" },
      ]
    : []

  const columns: Column<any>[] = [
    {
      key: "ac",
      header: "AC",
      render: (item) => <span className="font-medium">{item.ac?.kode ?? "—"}</span>,
    },
    {
      key: "lokasi",
      header: "Lokasi",
      render: (item) => item.ac?.ruangan ?? "—",
    },
    {
      key: "teknisi",
      header: "Teknisi",
      render: (item) => item.technician?.name ?? "—",
    },
    {
      key: "jenisPekerjaan",
      header: "Jenis Pekerjaan",
      render: (item) => <span className="text-xs font-medium">{getJenisPekerjaanLabel(item.jenisPekerjaan)}</span>,
    },
    {
      key: "tanggal",
      header: "Tanggal",
      sortable: true,
      render: (item) => <span className="text-xs">{formatDate(item.tanggal)}</span>,
    },
    {
      key: "statusSetelah",
      header: "Status Setelah",
      render: (item) => <StatusBadge status={item.statusSetelah} size="sm" />,
    },
  ]

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
          {loading ? (
            <Skeleton className="h-4 w-48 mt-1" />
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Selamat datang, {session?.user?.name ?? "User"}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={CARD_CLASS}>
                <Skeleton className="h-4 w-20 mb-3" />
                <Skeleton className="h-8 w-12 mb-2" />
                <Skeleton className="h-3 w-24" />
              </div>
            ))
          : (
            <>
              <StatCard
                title="Total AC"
                value={stats?.totalAC ?? 0}
                icon={AirVent}
                accentColor="blue"
              />
              <StatCard
                title="AC Merah"
                value={stats?.merahCount ?? 0}
                icon={AlertTriangle}
                accentColor="red"
              />
              <StatCard
                title="AC Kuning"
                value={stats?.kuningCount ?? 0}
                icon={AlertCircle}
                accentColor="yellow"
              />
              <StatCard
                title="AC Hijau"
                value={stats?.hijauCount ?? 0}
                icon={CheckCircle}
                accentColor="green"
              />
              <StatCard
                title="Maintenance Minggu Ini"
                value={stats?.maintenanceThisWeek ?? 0}
                icon={Calendar}
              />
            </>
          )}
      </div>

      <DataTable
        columns={columns}
        data={stats?.recentMaintenance ?? []}
        isLoading={loading}
        emptyMessage="Belum ada data maintenance."
        pageSize={5}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={CARD_CLASS}>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-blue-500" />
            Distribusi AC per Gedung
          </h2>
          {loading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : !stats?.acByGedung?.length ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
              <Building2 className="h-12 w-12 mb-3 opacity-40" />
              <p className="text-sm">Belum ada data gedung.</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.acByGedung} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                  <XAxis dataKey="gedungNama" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                      fontSize: "12px",
                    }}
                    formatter={(value: number) => [`${value} unit`, "Jumlah AC"]}
                  />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>

              {stats.totalAC > 0 && (
                <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700">
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wider">
                    Breakdown Status
                  </p>
                  <div className="flex h-6 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-700">
                    {statusBreakdown.map((s) =>
                      s.count > 0 ? (
                        <div
                          key={s.label}
                          className={`${s.color} transition-all duration-500`}
                          style={{ width: `${(s.count / stats.totalAC) * 100}%` }}
                        />
                      ) : null
                    )}
                  </div>
                  <div className="flex items-center gap-5 mt-2.5">
                    {statusBreakdown.map((s) => (
                      <span key={s.label} className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
                        <span className={`h-2.5 w-2.5 rounded-full ${s.color}`} />
                        {s.label}: {s.count}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className={CARD_CLASS}>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
            <Wrench className="h-5 w-5 text-orange-500" />
            Status AC
          </h2>
          {loading ? (
            <Skeleton className="h-64 w-full rounded-lg" />
          ) : !stats || stats.totalAC === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
              <CheckCircle className="h-12 w-12 mb-3 opacity-40" />
              <p className="text-sm">Belum ada data status AC.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {pieData.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid #e5e7eb",
                    fontSize: "12px",
                  }}
                  formatter={(value: number, name: string) => [`${value} unit`, name]}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={10}
                  formatter={(value: string) => (
                    <span className="text-sm text-gray-600 dark:text-gray-300">{value}</span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
