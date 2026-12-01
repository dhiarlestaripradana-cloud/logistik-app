// =====================================================================
//  Sentral Definisi Hak Akses (Dynamic RBAC) & Menu Sidebar.
//  - SUPER_ADMIN otomatis memiliki seluruh izin + menu eksklusif
//    (Master Cabang & Kelola Akun Admin).
//  - Role ADMIN memakai daftar izin dari `admin_profiles.allowed_menus`.
//  - Role OPERASIONAL (legacy) otomatis mendapat izin `operasional`.
// =====================================================================

export const PERMISSION_KEYS = [
  "dashboard",
  "perjalanan",
  "verifikasi",
  "sj_eksternal",
  "kunjungan_sales",
  "kas",
  "kas_manual",
  "operasional",
  "kendaraan",
  "master_bbm",
  "customer",
  "driver",
  "supplier",
  "bahan_murni",
  "produk_mixing",
  "katalog_harga",
  "penawaran",
  "laporan",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type PermissionMeta = {
  key: PermissionKey;
  label: string;
  deskripsi: string;
  group: "Operasional & Logistik" | "Keuangan & Kas" | "Master Data (Global)" | "B2B Kimia & Penawaran";
  href?: string; // undefined = sub-izin non-menu (mis. kas_manual)
};

export const PERMISSION_CATALOG: readonly PermissionMeta[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    deskripsi: "Ringkasan KPI, saldo kas, & alert dokumen",
    group: "Operasional & Logistik",
    href: "/dashboard",
  },
  {
    key: "perjalanan",
    label: "Surat Jalan",
    deskripsi: "Buat, edit, terbitkan, & cetak PDF Surat Jalan",
    group: "Operasional & Logistik",
    href: "/perjalanan",
  },
  {
    key: "verifikasi",
    label: "Verifikasi",
    deskripsi: "Review & setujui laporan perjalanan driver",
    group: "Operasional & Logistik",
    href: "/verifikasi",
  },
  {
    key: "sj_eksternal",
    label: "SJ Eksternal",
    deskripsi: "Buat, cetak PDF, & ACC kembali SJ Eksternal",
    group: "Operasional & Logistik",
    href: "/surat-jalan-eksternal",
  },
  {
    key: "kunjungan_sales",
    label: "Kunjungan Sales",
    deskripsi:
      "Jadwal kunjungan sales, monitoring lapangan, verifikasi batal kunjungan, & rekap PDF (tanpa verifikasi nego harga)",
    group: "Operasional & Logistik",
    href: "/kunjungan-sales",
  },
  {
    key: "laporan",
    label: "Laporan & Analitik",
    deskripsi: "Lihat laporan analitik & cetak PDF/CSV laporan",
    group: "Operasional & Logistik",
    href: "/laporan",
  },
  {
    key: "kas",
    label: "Buku Kas (Lihat & Cetak)",
    deskripsi: "Lihat saldo kas, mutasi kas, & cetak Buku Kas Umum",
    group: "Keuangan & Kas",
    href: "/kas",
  },
  {
    key: "kas_manual",
    label: "Input Kas Manual (Masuk / Keluar)",
    deskripsi: "Izinkan input modal masuk / kas keluar manual di Buku Kas",
    group: "Keuangan & Kas",
  },
  {
    key: "operasional",
    label: "Operasional Kantor",
    deskripsi: "Catat pengeluaran operasional kantor harian",
    group: "Keuangan & Kas",
    href: "/operasional",
  },
  {
    key: "kendaraan",
    label: "Kendaraan",
    deskripsi: "Kelola master armada & cetak status armada",
    group: "Master Data (Global)",
    href: "/kendaraan",
  },
  {
    key: "master_bbm",
    label: "Harga BBM",
    deskripsi: "Kelola harga resmi produk BBM",
    group: "Master Data (Global)",
    href: "/master-bbm",
  },
  {
    key: "customer",
    label: "Customer",
    deskripsi: "Kelola master customer & tarif default drop",
    group: "Master Data (Global)",
    href: "/customer",
  },
  {
    key: "driver",
    label: "Driver",
    deskripsi: "Kelola akun & biodata driver",
    group: "Master Data (Global)",
    href: "/driver",
  },
  {
    key: "supplier",
    label: "Master Supplier",
    deskripsi: "Kelola data supplier & cetak laporan supplier",
    group: "B2B Kimia & Penawaran",
    href: "/master/supplier",
  },
  {
    key: "bahan_murni",
    label: "Katalog Bahan Murni",
    deskripsi: "Kelola harga & daftar bahan baku murni",
    group: "B2B Kimia & Penawaran",
    href: "/master/bahan-murni",
  },
  {
    key: "produk_mixing",
    label: "Dapur Resep Mixing",
    deskripsi: "Kelola formula & HPP produk mixing",
    group: "B2B Kimia & Penawaran",
    href: "/master/produk-mixing",
  },
  {
    key: "katalog_harga",
    label: "Cetak Katalog Harga",
    deskripsi: "Simulasi & cetak PDF katalog harga",
    group: "B2B Kimia & Penawaran",
    href: "/master/katalog-harga",
  },
  {
    key: "penawaran",
    label: "Surat Penawaran",
    deskripsi: "Buat, edit, deal, & cetak PDF Surat Penawaran",
    group: "B2B Kimia & Penawaran",
    href: "/penawaran",
  },
] as const;

export const PERMISSION_SET = new Set<string>(PERMISSION_KEYS);

export function sanitizePermissions(list: readonly string[]): PermissionKey[] {
  const unique = new Set<PermissionKey>();
  for (const raw of list) {
    if (PERMISSION_SET.has(raw)) {
      unique.add(raw as PermissionKey);
    }
  }
  // Jika kas_manual dicentang, otomatis sertakan izin kas agar halaman /kas bisa dibuka.
  if (unique.has("kas_manual")) {
    unique.add("kas");
  }
  return [...unique];
}

/** Daftar menu ringkas (untuk mobile nav / server component tanpa `"use client"`). */
export function getVisibleNavLinks(
  role: string,
  allowedMenus: readonly PermissionKey[]
): Array<{ href: string; label: string }> {
  const isSuper = role === "SUPER_ADMIN";
  const allowSet = new Set<string>(allowedMenus);
  const can = (p: PermissionKey) => isSuper || allowSet.has(p);

  type NavDef =
    | {
        kind: "single";
        href: string;
        label: string;
        permission?: PermissionKey;
        superAdminOnly?: boolean;
        hideForSuperAdmin?: boolean;
      }
    | {
        kind: "group";
        groupLabel: string;
        items: Array<{ href: string; label: string; permission: PermissionKey }>;
      };

  const defs: NavDef[] = [
    { kind: "single", href: "/dashboard", label: "Dashboard", permission: "dashboard" },
    {
      kind: "group",
      groupLabel: "Surat Jalan",
      items: [
        { href: "/perjalanan", label: "Surat Jalan", permission: "perjalanan" },
        { href: "/surat-jalan-eksternal", label: "SJ Eksternal", permission: "sj_eksternal" },
      ],
    },
    { kind: "single", href: "/verifikasi", label: "Verifikasi", permission: "verifikasi" },
    { kind: "single", href: "/kunjungan-sales", label: "Kunjungan Sales", permission: "kunjungan_sales" },
    {
      kind: "group",
      groupLabel: "Kendaraan & BBM",
      items: [
        { href: "/kendaraan", label: "Kendaraan", permission: "kendaraan" },
        { href: "/master-bbm", label: "Harga BBM", permission: "master_bbm" },
      ],
    },
    {
      kind: "group",
      groupLabel: "Customer & Supplier",
      items: [
        { href: "/customer", label: "Customer", permission: "customer" },
        { href: "/master/supplier", label: "Supplier", permission: "supplier" },
      ],
    },
    {
      kind: "group",
      groupLabel: "Bahan & Mixing",
      items: [
        { href: "/master/bahan-murni", label: "Bahan Murni", permission: "bahan_murni" },
        { href: "/master/produk-mixing", label: "Resep Mixing", permission: "produk_mixing" },
      ],
    },
    {
      kind: "group",
      groupLabel: "Penawaran & Katalog",
      items: [
        { href: "/penawaran", label: "Surat Penawaran", permission: "penawaran" },
        { href: "/master/katalog-harga", label: "Katalog Harga", permission: "katalog_harga" },
      ],
    },
    { kind: "single", href: "/kas", label: "Buku Kas", permission: "kas" },
    { kind: "single", href: "/operasional", label: "Operasional", permission: "operasional" },
    { kind: "single", href: "/akun", label: "Kelola Akun", superAdminOnly: true },
    { kind: "single", href: "/driver", label: "Driver", permission: "driver", hideForSuperAdmin: true },
    { kind: "single", href: "/master-cabang", label: "Master Cabang", superAdminOnly: true },
    { kind: "single", href: "/laporan", label: "Laporan", permission: "laporan" },
  ];

  const out: Array<{ href: string; label: string }> = [];
  for (const def of defs) {
    if (def.kind === "single") {
      if (def.superAdminOnly) {
        if (isSuper) out.push({ href: def.href, label: def.label });
      } else if (isSuper) {
        if (!def.hideForSuperAdmin) out.push({ href: def.href, label: def.label });
      } else if (def.permission && allowSet.has(def.permission)) {
        out.push({ href: def.href, label: def.label });
      }
    } else {
      const allowed = def.items.filter((i) => can(i.permission));
      if (allowed.length === 0) continue;
      out.push({
        href: allowed[0].href,
        label: allowed.length > 1 ? def.groupLabel : allowed[0].label,
      });
    }
  }
  return out;
}

/** Halaman beranda pertama yang boleh dibuka oleh user admin berdasarkan izinnya. */
export function getDefaultAdminHome(
  role: string,
  allowedMenus: readonly string[]
): string {
  if (role === "SUPER_ADMIN") return "/dashboard";
  if (role === "OPERASIONAL") return "/operasional";
  if (role === "DRIVER") return "/tugas";
  if (role === "SALES") return "/sales";

  const set = new Set(allowedMenus);
  for (const item of PERMISSION_CATALOG) {
    if (item.href && set.has(item.key)) {
      return item.href;
    }
  }
  return "/login?expired=1";
}
