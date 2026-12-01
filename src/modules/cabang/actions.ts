"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { cabangSchema } from "./schema";

export async function saveCabang(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireSuperAdmin();
  } catch {
    return { error: "Akses ditolak. Hanya Super Admin yang dapat mengelola Master Cabang." };
  }

  const parsed = cabangSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Input cabang tidak valid." };
  }

  const { id, kode, nama, alamat, tambahanOngkirPerSatuan } = parsed.data;

  try {
    if (id) {
      await prisma.cabang.update({
        where: { id },
        data: {
          kode,
          nama,
          alamat: alamat ?? null,
          tambahanOngkirPerSatuan,
        },
      });
    } else {
      await prisma.cabang.create({
        data: {
          kode,
          nama,
          alamat: alamat ?? null,
          tambahanOngkirPerSatuan,
          isActive: true,
        },
      });
    }
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { error: "Kode atau nama cabang tersebut sudah terdaftar." };
    }
    return { error: "Gagal menyimpan data cabang." };
  }

  revalidatePath("/master-cabang");
  revalidatePath("/master/katalog-harga");
  revalidatePath("/penawaran");
  revalidatePath("/penawaran/buat-baru");
  revalidatePath("/akun");
  revalidatePath("/dashboard");
  revalidatePath("/laporan");
  return { success: true };
}

export async function toggleCabangAktif(id: string, _fd: FormData) {
  await requireSuperAdmin();

  const cabang = await prisma.cabang.findUnique({ where: { id } });
  if (!cabang) return;

  // Jangan izinkan menonaktifkan cabang terakhir yang masih aktif
  if (cabang.isActive) {
    const aktifCount = await prisma.cabang.count({ where: { isActive: true } });
    if (aktifCount <= 1) return;
  }

  await prisma.cabang.update({
    where: { id },
    data: { isActive: !cabang.isActive },
  });

  revalidatePath("/master-cabang");
  revalidatePath("/akun");
  revalidatePath("/dashboard");
  revalidatePath("/laporan");
}
