import { prisma } from "@/lib/db";
import { formatDateInputWIB } from "@/lib/utils/date";
import { sanitizePermissions, type PermissionKey } from "@/lib/permissions";

export type AdminUserDTO = {
  id: string;
  nama: string;
  username: string;
  role: "ADMIN" | "OPERASIONAL";
  namaRole: string;
  cabangId: string | null;
  cabangNama: string | null;
  telepon: string | null;
  nik: string | null;
  jenisKelamin: "LAKI_LAKI" | "PEREMPUAN" | null;
  tempatLahir: string | null;
  tanggalLahir: string | null;
  alamat: string | null;
  allowedMenus: PermissionKey[];
  isActive: boolean;
};

export async function getAdminUserList(): Promise<AdminUserDTO[]> {
  const rows = await prisma.user.findMany({
    where: {
      role: { in: ["ADMIN", "OPERASIONAL"] },
    },
    include: {
      cabang: { select: { id: true, nama: true } },
      adminProfile: true,
    },
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  return rows.map((u) => {
    const isLegacyOps = u.role === "OPERASIONAL";
    const allowedMenus: PermissionKey[] = isLegacyOps
      ? ["operasional"]
      : sanitizePermissions(u.adminProfile?.allowedMenus ?? []);

    return {
      id: u.id,
      nama: u.nama,
      username: u.username,
      role: isLegacyOps ? "OPERASIONAL" : "ADMIN",
      namaRole:
        u.adminProfile?.namaRole?.trim() ||
        (isLegacyOps ? "Staf Operasional" : "Admin"),
      cabangId: u.cabangId,
      cabangNama: u.cabang?.nama ?? null,
      telepon: u.telepon,
      nik: u.adminProfile?.nik ?? null,
      jenisKelamin: u.adminProfile?.jenisKelamin ?? null,
      tempatLahir: u.adminProfile?.tempatLahir ?? null,
      tanggalLahir: u.adminProfile?.tanggalLahir
        ? formatDateInputWIB(u.adminProfile.tanggalLahir)
        : null,
      alamat: u.adminProfile?.alamat ?? null,
      allowedMenus,
      isActive: u.isActive,
    };
  });
}
