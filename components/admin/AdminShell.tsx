"use client";

import {
  BarChart3,
  DatabaseBackup,
  ExternalLink,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import type { AdminRole } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AdminShellProps {
  admin: {
    id: string;
    username: string;
    fullName: string;
    role: AdminRole;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Vue générale", icon: LayoutDashboard, exact: true },
  { href: "/admin/registrations", label: "Visiteurs", icon: Users, exact: false },
  { href: "/admin/analytics", label: "Statistiques", icon: BarChart3, exact: false },
  { href: "/admin/qr-codes", label: "QR Codes", icon: QrCode, exact: false },
  { href: "/admin/reports", label: "Rapports", icon: FileSpreadsheet, exact: false },
  { href: "/admin/backups", label: "Sauvegardes", icon: DatabaseBackup, exact: false },
  { href: "/admin/settings", label: "Paramètres", icon: Settings, exact: false },
];

export function AdminShell({ admin, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.push("/admin/login");
    router.refresh();
  }

  function isActive(href: string, exact: boolean): boolean {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/otsm-logo.png"
            alt="Logo OTSM"
            width={34}
            height={34}
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-sun tracking-wider uppercase truncate">
            OTSM Admin
          </p>
          <p className="text-xs text-white/75 truncate">
            Foire Analanjirofo 2026
          </p>
        </div>
      </div>

      <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
                active
                  ? "bg-white/12 text-white shadow-[inset_3px_0_0_#E68415]"
                  : "text-white/70 hover:text-white hover:bg-white/6",
              )}
            >
              <Icon
                className={cn(
                  "w-4 h-4 shrink-0",
                  active ? "text-sun" : "text-white/60",
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2.5">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-white/80 hover:text-white bg-white/6 hover:bg-white/10 transition-colors"
        >
          <span>Formulaire visiteur</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        <div className="px-2 pt-1 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {admin.fullName}
            </p>
            <p className="text-[11px] text-white/60 truncate">
              {admin.role === "super_admin"
                ? "Administrateur principal"
                : "Administrateur OTSM"}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Se déconnecter"
            aria-label="Se déconnecter"
            className="p-2 rounded-md text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ivory flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-obsidian text-white sticky top-0 h-screen no-print">
        {navContent}
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden bg-obsidian text-white px-4 py-3 flex items-center justify-between no-print sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-white p-1 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/otsm-logo.png"
              alt="Logo OTSM"
              width={30}
              height={30}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <p className="text-xs font-bold text-sun uppercase">
              OTSM Admin
            </p>
            <p className="text-xs text-white/80">Foire 2026</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Ouvrir le menu"
          className="p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-ink/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-64 max-w-[82vw] bg-obsidian text-white h-full z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Fermer le menu"
              className="absolute top-3 right-3 p-1.5 rounded-md text-white/75 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {navContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="max-w-[1320px] mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
