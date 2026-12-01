"use server";

import { revalidatePath } from "next/cache";
import { hash } from "@node-rs/argon2";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { sanitizePermissions } from "@/lib/permissions";
import { adminUserSchema } from "./schema";

export async function saveAdminUser(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireSuperAdmin();
  } catch {
    return { error: "Akses ditolak. Hanya Super Admin yang dapat mengelola akun admin." };
  }

  const rawMenus = formData.getAll("allowedMenus").map(String);
  const rawObj = Object.fromEntries(formData.entries());

  const parsed = adminUserSchema.safeParse({
    ...rawObj,
    allowedMenus: sanitizePermissions(rawMenus),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Isian data akun admin tidak valid.",
    };
  }

  const {
    id,
    nama,
    username,
    password,
    namaRole,
    cabangId,
    telepon,
    nik,
    jenisKelamin,
    tempatLahir,
    tanggalLahir,
    alamat,
    allowedMenus,
  } = parsed.data;

  if (!id && !password) {
    return { error: "Password wajib diisi saat membuat akun admin baru." };
  }

  // Validasi cabangId jika diisi
  if (cabangId) {
    const cabang = await prisma.cabang.findUnique({
      where: { id: cabangId },
      select: { id: true },
    });
    if (!cabang) {
      return { error: "Cabang yang dipilih tidak ditemukan." };
    }
  }

  const passwordHash = password
    ? await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 })
    : undefined;

  const finalMenus = sanitizePermissions(allowedMenus);

  try {
    if (id) {
      const existing = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true },
      });
      if (
        !existing ||
        existing.role === "SUPER_ADMIN" ||
        existing.role === "DRIVER" ||
        existing.role === "SALES"
      ) {
        return { error: "Akun ini tidak dapat diubah lewat menu Kelola Admin." };
      }

      await prisma.user.update({
        where: { id },
        data: {
          nama,
          username,
          role: "ADMIN", // upgrade otomatis bila sebelumnya legacy OPERASIONAL
          cabangId: cabangId ?? null,
          telepon: telepon ?? null,
          ...(passwordHash ? { passwordHash } : {}),
          adminProfile: {
            upsert: {
              create: {
                namaRole,
                nik: nik ?? null,
                jenisKelamin: jenisKelamin ?? null,
                tempatLahir: tempatLahir ?? null,
                tanggalLahir: tanggalLahir ?? null,
                alamat: alamat ?? null,
                allowedMenus: finalMenus,
              },
              update: {
                namaRole,
                nik: nik ?? null,
                jenisKelamin: jenisKelamin ?? null,
                tempatLahir: tempatLahir ?? null,
                tanggalLahir: tanggalLahir ?? null,
                alamat: alamat ?? null,
                allowedMenus: finalMenus,
              },
            },
          },
        },
      });
    } else {
      await prisma.user.create({
        data: {
          nama,
          username,
          passwordHash: passwordHash!,
          role: "ADMIN",
          cabangId: cabangId ?? null,
          telepon: telepon ?? null,
          isActive: true,
          adminProfile: {
            create: {
              namaRole,
              nik: nik ?? null,
              jenisKelamin: jenisKelamin ?? null,
              tempatLahir: tempatLahir ?? null,
              tanggalLahir: tanggalLahir ?? null,
              alamat: alamat ?? null,
              allowedMenus: finalMenus,
            },
          },
        },
      });
    }
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { error: "Username tersebut sudah digunakan akun lain." };
    }
    return { error: "Gagal menyimpan data akun admin." };
  }

  revalidatePath("/akun");
  revalidatePath("/master-cabang");
  return { success: true };
}

export async function toggleAdminUserAktif(id: string, _fd: FormData) {
  await requireSuperAdmin();

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true },
  });
  if (
    !user ||
    user.role === "SUPER_ADMIN" ||
    user.role === "DRIVER" ||
    user.role === "SALES"
  ) {
    return;
  }

  await prisma.user.update({
    where: { id },
    data: { isActive: !user.isActive },
  });

  revalidatePath("/akun");
}
