import { cn } from "@/lib/utils"
import { getStatusColor } from "@/lib/utils"

interface StatusBadgeProps {
  status: "MERAH" | "KUNING" | "HIJAU"
  className?: string
  size?: "sm" | "md" | "lg"
}

export function StatusBadge({ status, className, size = "md" }: StatusBadgeProps) {
  const colors = getStatusColor(status)
  const dotLabel = { MERAH: "Merah", KUNING: "Kuning", HIJAU: "Hijau" }
  const sizeClasses = { sm: "px-2 py-0.5 text-xs gap-1", md: "px-3 py-1 text-sm gap-1.5", lg: "px-4 py-2 text-base gap-2" }

  return (
    <span className={cn("inline-flex items-center rounded-full font-medium", colors.badge, sizeClasses[size], className)}>
      <span className={cn("inline-block rounded-full", size === "sm" ? "h-1.5 w-1.5" : size === "lg" ? "h-3 w-3" : "h-2 w-2", colors.dot)} />
      {dotLabel[status]}
    </span>
  )
}
