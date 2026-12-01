"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck2, History, UserCircle2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const TABS = [
  { href: "/sales", label: "Jadwal", icon: CalendarCheck2, exact: true },
  { href: "/sales/riwayat", label: "Riwayat", icon: History, exact: false },
  { href: "/sales/profil", label: "Profil", icon: UserCircle2, exact: false },
];

export function SalesBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 border-t border-slate-200 bg-white/95 backdrop-blur">
      {TABS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact
          ? pathname === href ||
            (pathname.startsWith("/sales/") &&
              !pathname.startsWith("/sales/riwayat") &&
              !pathname.startsWith("/sales/profil"))
          : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition",
              active ? "text-emerald-700" : "text-slate-400 hover:text-slate-700"
            )}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
