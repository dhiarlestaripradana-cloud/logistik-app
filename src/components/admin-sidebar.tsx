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
  FileOutput,
  Fuel,
  FlaskConical,
  Boxes,
  FileSpreadsheet,
  Tag,
  Building2,
  KeyRound,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { logoutTanpaRedirect } from "@/modules/auth/actions";
import { GantiPasswordModal } from "./ganti-password-modal";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/perjalanan", label: "Surat Jalan", icon: FileText },
  { href: "/verifikasi", label: "Verifikasi", icon: ClipboardCheck },
  { href: "/surat-jalan-eksternal", label: "SJ Eksternal", icon: FileOutput },
  { href: "/kendaraan", label: "Kendaraan", icon: Truck },
  { href: "/master-bbm", label: "Harga BBM", icon: Fuel },
  { href: "/customer", label: "Customer", icon: Store },
  { href: "/driver", label: "Driver", icon: Users },
  { href: "/kas", label: "Buku Kas", icon: Wallet },
  { href: "/operasional", label: "Operasional Kantor", icon: Receipt },
  { href: "/master/supplier", label: "Master Supplier", icon: Building2 },
  { href: "/master/bahan-murni", label: "Katalog Bahan Murni", icon: Boxes },
  { href: "/master/produk-mixing", label: "Dapur Resep Mixing", icon: FlaskConical },
  { href: "/master/katalog-harga", label: "Cetak Katalog Harga", icon: Tag },
  { href: "/penawaran", label: "Surat Penawaran", icon: FileSpreadsheet },
  { href: "/laporan", label: "Laporan", icon: BarChart3 },
];

export function AdminSidebar({
  nama,
  role,
}: {
  nama: string;
  role: string;
}) {
  const pathname = usePathname();
  const [keluarPending, startTransition] = useTransition();
  const [modalPasswordOpen, setModalPasswordOpen] = useState(false);
  // Role OPERASIONAL hanya melihat menu yang boleh ia akses.
  const nav = role === "OPERASIONAL" ? NAV.filter((n) => n.href === "/operasional") : NAV;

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
        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg">
          <Image
            src="/logo.png"
            alt="Logo PT"
            width={40}
            height={40}
            className="object-contain"
          />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-slate-900">
            PT Dhiar Lestari Pradana
          </div>
          <div className="text-xs text-slate-500">
            {role === "OPERASIONAL" ? "Panel Operasional" : "Panel Super Admin"}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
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
