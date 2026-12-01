"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  ClipboardCheck,
  BarChart3,
  Truck,
  Store,
  Users,
  Receipt,
  Wallet,
  LogOut,
  FlaskConical,
  FileSpreadsheet,
  KeyRound,
  MapPin,
  UserCog,
  Briefcase,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { PermissionKey } from "@/lib/permissions";
import { logoutTanpaRedirect } from "@/modules/auth/actions";
import { GantiPasswordModal } from "./ganti-password-modal";

type SingleNavItem = {
  kind: "single";
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: PermissionKey;
  superAdminOnly?: boolean;
  hideForSuperAdmin?: boolean;
  matchPrefixes?: string[];
};

type GroupNavItem = {
  kind: "group";
  groupLabel: string;
  icon: typeof LayoutDashboard;
  items: Array<{
    href: string;
    label: string;
    permission: PermissionKey;
    matchPrefixes?: string[];
  }>;
};

type NavDef = SingleNavItem | GroupNavItem;

const NAV: NavDef[] = [
  { kind: "single", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard" },
  {
    kind: "group",
    groupLabel: "Surat Jalan",
    icon: FileText,
    items: [
      { href: "/perjalanan", label: "Surat Jalan", permission: "perjalanan" },
      { href: "/surat-jalan-eksternal", label: "SJ Eksternal", permission: "sj_eksternal" },
    ],
  },
  { kind: "single", href: "/verifikasi", label: "Verifikasi", icon: ClipboardCheck, permission: "verifikasi" },
  {
    kind: "single",
    href: "/kunjungan-sales",
    label: "Kunjungan Sales",
    icon: Briefcase,
    permission: "kunjungan_sales",
  },
  {
    kind: "group",
    groupLabel: "Kendaraan & BBM",
    icon: Truck,
    items: [
      { href: "/kendaraan", label: "Kendaraan", permission: "kendaraan" },
      { href: "/master-bbm", label: "Harga BBM", permission: "master_bbm" },
    ],
  },
  {
    kind: "group",
    groupLabel: "Customer & Supplier",
    icon: Store,
    items: [
      { href: "/customer", label: "Customer", permission: "customer" },
      { href: "/master/supplier", label: "Supplier", permission: "supplier" },
    ],
  },
  {
    kind: "group",
    groupLabel: "Bahan & Mixing",
    icon: FlaskConical,
    items: [
      { href: "/master/bahan-murni", label: "Bahan Murni", permission: "bahan_murni" },
      { href: "/master/produk-mixing", label: "Resep Mixing", permission: "produk_mixing" },
    ],
  },
  {
    kind: "group",
    groupLabel: "Penawaran & Katalog",
    icon: FileSpreadsheet,
    items: [
      { href: "/penawaran", label: "Surat Penawaran", permission: "penawaran" },
      { href: "/master/katalog-harga", label: "Cetak Katalog Harga", permission: "katalog_harga" },
    ],
  },
  { kind: "single", href: "/kas", label: "Buku Kas", icon: Wallet, permission: "kas" },
  { kind: "single", href: "/operasional", label: "Operasional Kantor", icon: Receipt, permission: "operasional" },
  // Super Admin memakai menu terpadu "Kelola Akun" (Tab Admin | Driver | Sales)
  {
    kind: "single",
    href: "/akun",
    label: "Kelola Akun",
    icon: UserCog,
    superAdminOnly: true,
    matchPrefixes: ["/akun", "/driver"],
  },
  // Non-SuperAdmin yang dicentang izin `driver` tetap melihat menu Driver
  {
    kind: "single",
    href: "/driver",
    label: "Driver",
    icon: Users,
    permission: "driver",
    hideForSuperAdmin: true,
  },
  { kind: "single", href: "/master-cabang", label: "Master Cabang", icon: MapPin, superAdminOnly: true },
  { kind: "single", href: "/laporan", label: "Laporan", icon: BarChart3, permission: "laporan" },
];

type ResolvedNavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  matchPrefixes: string[];
};

function resolveSidebarNav(
  role: string,
  allowedMenus: readonly PermissionKey[]
): ResolvedNavItem[] {
  const isSuper = role === "SUPER_ADMIN";
  const allowSet = new Set<string>(allowedMenus);
  const can = (p: PermissionKey) => isSuper || allowSet.has(p);

  const resolved: ResolvedNavItem[] = [];
  for (const def of NAV) {
    if (def.kind === "single") {
      const ok = def.superAdminOnly
        ? isSuper
        : isSuper
          ? !def.hideForSuperAdmin
          : def.permission
            ? allowSet.has(def.permission)
            : false;
      if (!ok) continue;
      resolved.push({
        href: def.href,
        label: def.label,
        icon: def.icon,
        matchPrefixes: def.matchPrefixes ?? [def.href],
      });
    } else {
      const allowed = def.items.filter((i) => can(i.permission));
      if (allowed.length === 0) continue;
      resolved.push({
        href: allowed[0].href,
        label: allowed.length > 1 ? def.groupLabel : allowed[0].label,
        icon: def.icon,
        matchPrefixes: allowed.flatMap((i) => i.matchPrefixes ?? [i.href]),
      });
    }
  }
  return resolved;
}

export function getVisibleNavItems(
  role: string,
  allowedMenus: readonly PermissionKey[]
): Array<{ href: string; label: string }> {
  return resolveSidebarNav(role, allowedMenus).map(({ href, label }) => ({
    href,
    label,
  }));
}

export function AdminSidebar({
  nama,
  role,
  namaRole,
  cabangNama,
  allowedMenus,
}: {
  nama: string;
  role: string;
  namaRole?: string;
  cabangNama?: string | null;
  allowedMenus: readonly PermissionKey[];
}) {
  const pathname = usePathname();
  const [keluarPending, startTransition] = useTransition();
  const [modalPasswordOpen, setModalPasswordOpen] = useState(false);

  const isSuper = role === "SUPER_ADMIN";
  const nav = resolveSidebarNav(role, allowedMenus);

  const panelLabel = isSuper
    ? "Panel Super Admin"
    : role === "OPERASIONAL"
      ? "Panel Operasional"
      : `Panel ${namaRole || "Admin"}`;

  const keluar = () =>
    startTransition(async () => {
      try {
        await logoutTanpaRedirect();
      } finally {
        window.location.replace("/login");
      }
    });

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg">
          <Image
            src="/logo.png"
            alt="Logo PT"
            width={40}
            height={40}
            className="object-contain"
          />
        </div>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-slate-900">
            PT Dhiar Lestari Pradana
          </div>
          <div className="truncate text-xs text-slate-500">{panelLabel}</div>
          {!isSuper && (
            <div className="mt-1 inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
              {cabangNama ? `Cabang ${cabangNama}` : "Semua Cabang"}
            </div>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.map(({ href, label, icon: Icon, matchPrefixes }) => {
          const prefixes = matchPrefixes ?? [href];
          const active = prefixes.some((p) =>
            p === "/dashboard"
              ? pathname === "/dashboard"
              : pathname === p || pathname.startsWith(`${p}/`)
          );
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                active
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon size={17} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-200 p-3">
        <div className="mb-2 truncate px-3 text-xs text-slate-500">
          Masuk sebagai <span className="font-medium text-slate-700">{nama}</span>
        </div>
        <button
          type="button"
          onClick={() => setModalPasswordOpen(true)}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <KeyRound size={17} />
          Ganti Password
        </button>
        <button
          type="button"
          disabled={keluarPending}
          onClick={keluar}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
        >
          <LogOut size={17} />
          {keluarPending ? "Keluar..." : "Keluar"}
        </button>
      </div>

      <GantiPasswordModal
        open={modalPasswordOpen}
        onClose={() => setModalPasswordOpen(false)}
      />
    </aside>
  );
}

export function AdminMobileLogoutButton() {
  const [keluarPending, startTransition] = useTransition();
  const [modalPasswordOpen, setModalPasswordOpen] = useState(false);
  const keluar = () =>
    startTransition(async () => {
      try {
        await logoutTanpaRedirect();
      } finally {
        window.location.replace("/login");
      }
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setModalPasswordOpen(true)}
        className="whitespace-nowrap rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
      >
        Password
      </button>
      <button
        type="button"
        disabled={keluarPending}
        onClick={keluar}
        className="whitespace-nowrap rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
      >
        {keluarPending ? "Keluar..." : "Keluar"}
      </button>
      <GantiPasswordModal
        open={modalPasswordOpen}
        onClose={() => setModalPasswordOpen(false)}
      />
    </>
  );
}
