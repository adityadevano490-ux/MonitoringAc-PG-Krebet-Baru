"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  AirVent,
  Wrench,
  Calendar,
  FileText,
  Users,
  Settings,
  ChevronLeft,
  LogOut,
  Building2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const menuItems = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    roles: ["ADMIN", "TEKNISI", "VIEWER"],
  },
  { label: "Gedung", href: "/gedung", icon: Building2, roles: ["ADMIN"] },
  {
    label: "Daftar AC",
    href: "/ac",
    icon: AirVent,
    roles: ["ADMIN", "TEKNISI", "VIEWER"],
  },
  {
    label: "Maintenance",
    href: "/maintenance",
    icon: Wrench,
    roles: ["ADMIN", "TEKNISI"],
  },
  {
    label: "Jadwal",
    href: "/jadwal",
    icon: Calendar,
    roles: ["ADMIN", "TEKNISI", "VIEWER"],
  },
  {
    label: "Laporan",
    href: "/laporan",
    icon: FileText,
    roles: ["ADMIN", "VIEWER"],
  },
  { label: "Pengguna", href: "/pengguna", icon: Users, roles: ["ADMIN"] },
  {
    label: "Pengaturan",
    href: "/pengaturan",
    icon: Settings,
    roles: ["ADMIN"],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const [logoError, setLogoError] = useState(false);

  const filteredItems = menuItems.filter((item) =>
    item.roles.includes(role || ""),
  );

  const sidebarContent = (
    <div
      className={cn(
        "flex h-full flex-col border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 transition-all duration-200",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <div className="flex h-16 items-center justify-between px-3 border-b border-gray-200 dark:border-gray-700">
        {!collapsed && (
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400 hover:opacity-80 transition-opacity flex-1 min-w-0"
          >
            <div className="flex items-center justify-center flex-shrink-0">
              <Image
                src="/logo.png"
                alt="AC Monitor Logo"
                width={48}
                height={48}
                className="object-contain w-12 h-12"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold leading-tight truncate">
                AC Monitor
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400 font-normal truncate">
                PG Krebet
              </span>
            </div>
          </Link>
        )}
        {collapsed && (
          <Link
            href="/"
            className="flex items-center justify-center hover:opacity-80 transition-opacity flex-shrink-0"
          >
            <Image
              src="/logo.png"
              alt="AC Monitor Logo"
              width={40}
              height={40}
              className="object-contain w-10 h-10"
              priority
            />
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          className="hidden lg:flex flex-shrink-0"
        >
          <ChevronLeft
            className={cn(
              "h-4 w-4 transition-transform",
              collapsed && "rotate-180",
            )}
          />
        </Button>
      </div>

      <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
        <TooltipProvider delayDuration={0}>
          {filteredItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    onClick={onMobileClose}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800",
                      collapsed && "justify-center px-2",
                    )}
                  >
                    <item.icon className="h-5 w-5 flex-shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                </TooltipTrigger>
                {collapsed && (
                  <TooltipContent side="right">{item.label}</TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </TooltipProvider>
      </nav>

      <div className="border-t border-gray-200 dark:border-gray-700 p-2">
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 w-full transition-colors",
                  collapsed && "justify-center px-2",
                )}
              >
                <LogOut className="h-5 w-5 flex-shrink-0" />
                {!collapsed && <span>Logout</span>}
              </button>
            </TooltipTrigger>
            {collapsed && <TooltipContent side="right">Logout</TooltipContent>}
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onMobileClose}
        />
      )}
      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-full transition-transform lg:translate-x-0 lg:static lg:z-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
