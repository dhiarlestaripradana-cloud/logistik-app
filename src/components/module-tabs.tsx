import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { hasPermission, type ActiveAdminContext } from "@/lib/auth-guard";
import type { PermissionKey } from "@/lib/permissions";

export type ModuleTabItem = {
  href: string;
  label: string;
  permission: PermissionKey;
};

export const TABS_SURAT_JALAN: readonly ModuleTabItem[] = [
  { href: "/perjalanan", label: "Surat Jalan", permission: "perjalanan" },
  {
    href: "/surat-jalan-eksternal",
    label: "Surat Jalan Eksternal",
    permission: "sj_eksternal",
  },
];

export const TABS_KENDARAAN_BBM: readonly ModuleTabItem[] = [
  { href: "/kendaraan", label: "Kendaraan", permission: "kendaraan" },
  { href: "/master-bbm", label: "Harga BBM", permission: "master_bbm" },
];

export const TABS_CUSTOMER_SUPPLIER: readonly ModuleTabItem[] = [
  { href: "/customer", label: "Customer", permission: "customer" },
  { href: "/master/supplier", label: "Supplier", permission: "supplier" },
];

export const TABS_BAHAN_MIXING: readonly ModuleTabItem[] = [
  {
    href: "/master/bahan-murni",
    label: "Katalog Bahan Murni",
    permission: "bahan_murni",
  },
  {
    href: "/master/produk-mixing",
    label: "Dapur Resep Mixing",
    permission: "produk_mixing",
  },
];

export const TABS_KATALOG_PENAWARAN: readonly ModuleTabItem[] = [
  { href: "/penawaran", label: "Surat Penawaran", permission: "penawaran" },
  {
    href: "/master/katalog-harga",
    label: "Cetak Katalog Harga",
    permission: "katalog_harga",
  },
];

/**
 * Tab navigasi terpadu antar modul yang diringkas di sidebar.
 * Otomatis menyaring tab berdasarkan hak akses user; jika hanya 1 tab yang boleh diakses,
 * bar tab disembunyikan agar tampilan tetap bersih.
 */
export function ModuleTabs({
  ctx,
  activeHref,
  tabs,
}: {
  ctx: ActiveAdminContext;
  activeHref: string;
  tabs: readonly ModuleTabItem[];
}) {
  const visible = tabs.filter((t) => hasPermission(ctx, t.permission));
  if (visible.length <= 1) return null;

  return (
    <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
      {visible.map((tab) => {
        const active = tab.href === activeHref;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium transition",
              active
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
