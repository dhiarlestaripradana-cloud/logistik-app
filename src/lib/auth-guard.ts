import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getDefaultAdminHome,
  PERMISSION_KEYS,
  sanitizePermissions,
  type PermissionKey,
} from "@/lib/permissions";

export type ActiveAdminContext = {
  userId: string;
  nama: string;
  role: Role;
  namaRole: string;
  cabangId: string | null; // null = akses seluruh cabang (Super Admin / Admin Pusat)
  cabangKode: string | null;
  cabangNama: string | null;
  allowedMenus: PermissionKey[];
  isSuperAdmin: boolean;
};

// Verifikasi ganda terhadap database agar pencabutan akses (isActive = false)
// atau perubahan role/izin langsung berlaku seketika tanpa menunggu JWT kadaluarsa.
export async function verifyActiveSession(allowedRoles: readonly Role[]) {
  const session = await auth();
  if (!session?.user?.id) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isActive: true, role: true, nama: true },
  });
  if (!dbUser || !dbUser.isActive || !allowedRoles.includes(dbUser.role)) {
    return null;
  }

  session.user.role = dbUser.role;
  session.user.nama = dbUser.nama;
  return session;
}

export async function getActiveAdminContext(): Promise<ActiveAdminContext | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      nama: true,
      role: true,
      isActive: true,
      cabangId: true,
      cabang: { select: { id: true, kode: true, nama: true, isActive: true } },
      adminProfile: { select: { namaRole: true, allowedMenus: true } },
    },
  });

  if (
    !dbUser ||
    !dbUser.isActive ||
    dbUser.role === "DRIVER" ||
    dbUser.role === "SALES"
  ) {
    return null;
  }

  if (dbUser.role === "SUPER_ADMIN") {
    return {
      userId: dbUser.id,
      nama: dbUser.nama,
      role: dbUser.role,
      namaRole: "Super Admin",
      cabangId: null,
      cabangKode: null,
      cabangNama: null,
      allowedMenus: [...PERMISSION_KEYS],
      isSuperAdmin: true,
    };
  }

  if (dbUser.role === "OPERASIONAL") {
    return {
      userId: dbUser.id,
      nama: dbUser.nama,
      role: dbUser.role,
      namaRole: "Staf Operasional",
      cabangId: dbUser.cabangId,
      cabangKode: dbUser.cabang?.kode ?? null,
      cabangNama: dbUser.cabang?.nama ?? null,
      allowedMenus: ["operasional"],
      isSuperAdmin: false,
    };
  }

  // Role ADMIN (dinamis dengan namaRole & allowedMenus custom)
  const allowedMenus = sanitizePermissions(
    dbUser.adminProfile?.allowedMenus ?? []
  );

  return {
    userId: dbUser.id,
    nama: dbUser.nama,
    role: dbUser.role,
    namaRole: dbUser.adminProfile?.namaRole?.trim() || "Admin",
    cabangId: dbUser.cabangId,
    cabangKode: dbUser.cabang?.kode ?? null,
    cabangNama: dbUser.cabang?.nama ?? null,
    allowedMenus,
    isSuperAdmin: false,
  };
}

export function hasPermission(
  ctx: Pick<ActiveAdminContext, "isSuperAdmin" | "allowedMenus">,
  perm: PermissionKey
): boolean {
  if (ctx.isSuperAdmin) return true;
  return ctx.allowedMenus.includes(perm);
}

export async function requireSuperAdmin(): Promise<ActiveAdminContext> {
  const ctx = await getActiveAdminContext();
  if (!ctx || !ctx.isSuperAdmin) {
    throw new Error("UNAUTHORIZED");
  }
  return ctx;
}

export async function requirePermission(
  perm: PermissionKey
): Promise<ActiveAdminContext> {
  const ctx = await getActiveAdminContext();
  if (!ctx || !hasPermission(ctx, perm)) {
    throw new Error("UNAUTHORIZED");
  }
  return ctx;
}

export async function requireAnyPermission(
  perms: readonly PermissionKey[]
): Promise<ActiveAdminContext> {
  const ctx = await getActiveAdminContext();
  if (!ctx || !perms.some((p) => hasPermission(ctx, p))) {
    throw new Error("UNAUTHORIZED");
  }
  return ctx;
}

export async function requirePageSuperAdmin(): Promise<ActiveAdminContext> {
  const ctx = await getActiveAdminContext();
  if (!ctx) redirect("/login?expired=1");
  if (!ctx.isSuperAdmin) {
    redirect(getDefaultAdminHome(ctx.role, ctx.allowedMenus));
  }
  return ctx;
}

export async function requirePagePermission(
  perm: PermissionKey
): Promise<ActiveAdminContext> {
  const ctx = await getActiveAdminContext();
  if (!ctx) redirect("/login?expired=1");
  if (!hasPermission(ctx, perm)) {
    redirect(getDefaultAdminHome(ctx.role, ctx.allowedMenus));
  }
  return ctx;
}

// Gerbang otorisasi Server Action / API Route.
// Jika `perm` diberikan, mengizinkan SUPER_ADMIN maupun ADMIN yang memiliki izin `perm`.
// Jika `perm` tidak diberikan, hanya mengizinkan SUPER_ADMIN (default aman).
export async function requireAdmin(perm?: PermissionKey) {
  const ctx = perm ? await requirePermission(perm) : await requireSuperAdmin();
  return {
    user: {
      id: ctx.userId,
      nama: ctx.nama,
      role: ctx.role,
    },
    ctx,
  };
}

// Guard role DRIVER — dipakai seluruh query & action portal driver.
export async function requireDriver() {
  const session = await verifyActiveSession(["DRIVER"]);
  if (!session) {
    throw new Error("Tidak berwenang: area ini khusus Driver.");
  }
  return session;
}

// Guard area kantor: SUPER_ADMIN, ADMIN, & OPERASIONAL —
// dipakai untuk Ganti Password Mandiri dan helper operasional umum.
export async function requireKantor() {
  const session = await verifyActiveSession([
    "SUPER_ADMIN",
    "ADMIN",
    "OPERASIONAL",
  ]);
  if (!session) {
    throw new Error("Tidak berwenang: aksi ini khusus staf kantor.");
  }
  return session;
}

// ---------------------------------------------------------------------
//  MULTI-CABANG HELPERS
// ---------------------------------------------------------------------

/** Mengembalikan ID cabang default (Bekasi / BKS, atau cabang aktif pertama). */
export async function getDefaultCabangId(): Promise<string> {
  const bekasi = await prisma.cabang.findFirst({
    where: { kode: "BKS" },
    select: { id: true },
  });
  if (bekasi) return bekasi.id;

  const first = await prisma.cabang.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (first) return first.id;

  const created = await prisma.cabang.create({
    data: { kode: "BKS", nama: "Bekasi", alamat: "Kantor Pusat Bekasi" },
    select: { id: true },
  });
  return created.id;
}

/**
 * Menentukan cakupan cabang untuk query READ:
 * - Jika user terikat ke 1 cabang (mis. Admin Solo): SELALU terkunci ke cabangnya.
 * - Jika user global (Super Admin / Admin Pusat): boleh pilih 1 cabang atau null (Semua Cabang).
 */
export function resolveCabangScope(
  ctx: Pick<ActiveAdminContext, "cabangId">,
  requestedCabangId?: string | null
): string | null {
  if (ctx.cabangId) return ctx.cabangId;
  const req = requestedCabangId?.trim();
  return req ? req : null;
}

/**
 * Menentukan cabangId untuk operasi WRITE (insert transaksi):
 * - Jika user terikat ke 1 cabang: SELALU pakai cabangnya (anti-tampering).
 * - Jika user global: pakai `requestedCabangId` jika valid, atau default Bekasi.
 */
export async function resolveWriteCabangId(
  ctx: Pick<ActiveAdminContext, "cabangId">,
  requestedCabangId?: string | null
): Promise<string> {
  if (ctx.cabangId) return ctx.cabangId;
  const req = requestedCabangId?.trim();
  if (req) {
    const exists = await prisma.cabang.findUnique({
      where: { id: req },
      select: { id: true },
    });
    if (exists) return exists.id;
  }
  return getDefaultCabangId();
}

/** Memastikan user yang terikat cabang tidak bisa mengakses/mengubah data cabang lain. */
export function assertCabangAccess(
  ctx: Pick<ActiveAdminContext, "cabangId">,
  recordCabangId: string | null | undefined
) {
  if (ctx.cabangId && recordCabangId && ctx.cabangId !== recordCabangId) {
    throw new Error("Akses ditolak: data ini milik cabang lain.");
  }
}

export async function requireSales() {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) throw new Error("Akses ditolak: khusus sales.");
  return session;
}
