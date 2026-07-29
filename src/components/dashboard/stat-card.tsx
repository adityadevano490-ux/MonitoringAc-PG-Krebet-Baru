import { cn } from "@/lib/utils"
import { LucideIcon } from "lucide-react"

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  accentColor?: "red" | "yellow" | "green" | "blue" | "default"
  className?: string
}

export function StatCard({ title, value, subtitle, icon: Icon, accentColor = "default", className }: StatCardProps) {
  const borderColors = {
    red: "border-l-red-500",
    yellow: "border-l-yellow-500",
    green: "border-l-green-500",
    blue: "border-l-blue-500",
    default: "border-l-gray-300 dark:border-l-gray-600",
  }
  const iconBgColors = {
    red: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
    yellow: "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400",
    green: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    blue: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    default: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  }

  return (
    <div className={cn("rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 border-l-4", borderColors[accentColor], className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
          <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{subtitle}</p>}
        </div>
        <div className={cn("rounded-lg p-3", iconBgColors[accentColor])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}
