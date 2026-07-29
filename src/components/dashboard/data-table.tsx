"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { ChevronLeft, ChevronRight, Search, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export interface Column<T> {
  key: string
  header: string
  sortable?: boolean
  render?: (item: T) => React.ReactNode
  className?: string
}

interface DataTableProps<T> {
  columns: Column<T>[]
  data: T[]
  isLoading?: boolean
  searchPlaceholder?: string
  onSearch?: (query: string) => void
  searchValue?: string
  emptyMessage?: string
  pageSize?: number
  onRowClick?: (item: T) => void
}

export function DataTable<T extends Record<string, any>>({
  columns, data, isLoading, searchPlaceholder = "Cari...",
  onSearch, searchValue = "", emptyMessage = "Tidak ada data.",
  pageSize = 10, onRowClick,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = React.useState<string>("")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [page, setPage] = React.useState(1)

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc")
    } else {
      setSortKey(key)
      setSortDir("asc")
    }
    setPage(1)
  }

  const sorted = React.useMemo(() => {
    if (!sortKey) return data
    return [...data].sort((a, b) => {
      const aVal = a[sortKey]; const bVal = b[sortKey]
      if (aVal == null) return 1; if (bVal == null) return -1
      if (aVal < bVal) return sortDir === "asc" ? -1 : 1
      if (aVal > bVal) return sortDir === "asc" ? 1 : -1
      return 0
    })
  }, [data, sortKey, sortDir])

  const totalPages = Math.ceil(sorted.length / pageSize)
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="space-y-4">
      {onSearch && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder={searchPlaceholder} value={searchValue} onChange={e => onSearch(e.target.value)} className="pl-9" />
        </div>
      )}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                {columns.map(col => (
                  <th key={col.key} className={cn("px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider", col.sortable && "cursor-pointer select-none hover:text-gray-700 dark:hover:text-gray-200", col.className)} onClick={() => col.sortable && handleSort(col.key)}>
                    <div className="flex items-center gap-1">
                      {col.header}
                      {col.sortable && sortKey === col.key ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : col.sortable && <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {isLoading ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {columns.map(col => <td key={col.key} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>)}
                </tr>
              )) : paginated.length === 0 ? (
                <tr><td colSpan={columns.length} className="px-4 py-12 text-center text-gray-400 dark:text-gray-500"><div className="flex flex-col items-center gap-2"><div className="text-4xl">📋</div><p>{emptyMessage}</p></div></td></tr>
              ) : paginated.map((item, idx) => (
                <tr key={idx} className={cn("hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors", onRowClick && "cursor-pointer")} onClick={() => onRowClick?.(item)}>
                  {columns.map(col => (
                    <td key={col.key} className={cn("px-4 py-3 text-gray-700 dark:text-gray-300", col.className)}>
                      {col.render ? col.render(item) : item[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Menampilkan {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, sorted.length)} dari {sorted.length}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="text-sm text-gray-600 dark:text-gray-300">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}><ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
