"use server";

import { revalidatePath } from "next/cache";
import { hash } from "@node-rs/argon2";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth-guard";
import { extractFieldErrors } from "@/lib/utils/zod";
import { driverSchema } from "./schema";
import type { JenisKelamin, JenisSim } from "@prisma/client";

const ARGON2_OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export type DriverActionResult = {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function saveDriver(input: unknown): Promise<DriverActionResult> {
  try {
    await requireAdmin("driver");
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = driverSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Periksa kembali kolom yang ditandai merah.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const d = parsed.data;
  const profil = {
    jenisKelamin: d.jenisKelamin as JenisKelamin,
    tempatLahir: d.tempatLahir ?? null,
    tanggalLahir: d.tanggalLahir ?? null,
    alamat: d.alamat ?? null,
  };
  const simRows = d.sims.map((s) => ({
    noSim: s.noSim,
    jenisSim: s.jenisSim as JenisSim,
    masaBerlakuSim: s.masaBerlakuSim,
  }));

  try {
    if (d.id) {
      const pw = d.password?.trim();
      await prisma.user.update({
        where: { id: d.id, role: "DRIVER" },
        data: {
          nama: d.nama,
          telepon: d.telepon ?? null,
          ...(pw ? { passwordHash: await hash(pw, ARGON2_OPTS) } : {}),
          driverProfile: {
            upsert: {
              create: { ...profil, sims: { create: simRows } },
              update: { ...profil, sims: { deleteMany: {}, create: simRows } },
            },
          },
        },
      });
    } else {
      const passwordHash = await hash(d.password!.trim(), ARGON2_OPTS);
      await prisma.user.create({
        data: {
          nama: d.nama,
          username: d.username,
          passwordHash,
          role: "DRIVER",
          telepon: d.telepon ?? null,
          driverProfile: { create: { ...profil, sims: { create: simRows } } },
        },
      });
    }
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return {
        error: "Username tersebut sudah dipakai.",
        fieldErrors: { username: "Username sudah dipakai — gunakan yang lain." },
      };
    }
    return { error: "Gagal menyimpan data driver. Coba lagi." };
  }

  revalidatePath("/driver");
  revalidatePath("/akun");
  revalidatePath("/dashboard");
  return { success: true };
}

// SOFT-DELETE: akun dinonaktifkan, BUKAN dihapus — riwayat & audit utuh.
// Cegah penonaktifan bila driver sedang memegang perjalanan aktif.
export async function toggleDriverAktif(id: string, _fd: FormData) {
  await requireAdmin("driver");
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || u.role !== "DRIVER") return;

  if (u.isActive) {
    const tripAktif = await prisma.perjalanan.count({
      where: { driverId: id, status: { in: ["DITUGASKAN", "BERJALAN"] } },
    });
    if (tripAktif > 0) return;
  }

  await prisma.user.update({ where: { id }, data: { isActive: !u.isActive } });
  revalidatePath("/driver");
  revalidatePath("/akun");
  revalidatePath("/dashboard");
}
