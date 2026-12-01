"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { statusArmadaBerdasarkanServis } from "@/lib/utils/armada";
import { kendaraanSchema } from "./schema";

export async function saveKendaraan(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  try {
    await requireAdmin("kendaraan");
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = kendaraanSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const { id, kirBerlakuSampai, jenisKendaraan, status: inputStatus, ...rest } =
    parsed.data;
  const statusServisOtomatis = statusArmadaBerdasarkanServis(rest);

  try {
    let savedId = id ?? "";
    if (id) {
      const lama = await prisma.kendaraan.findUnique({ where: { id } });
      if (!lama) return { error: "Data kendaraan tidak ditemukan." };

      // Jangan biarkan edit form melepas kunci armada yang sedang DALAM_PERJALANAN.
      // Jika status operasional normal (TERSEDIA / PERLU_SERVIS), hitung ulang otomatis
      // dari odometer & KM servis terbaru agar update servis langsung akurat.
      let statusFinal = inputStatus ?? lama.status;
      if (lama.status === "DALAM_PERJALANAN") {
        statusFinal = "DALAM_PERJALANAN";
      } else if (statusFinal === "TERSEDIA" || statusFinal === "PERLU_SERVIS") {
        statusFinal = statusServisOtomatis;
      }

      await prisma.kendaraan.update({
        where: { id },
        data: {
          ...rest,
          kirBerlakuSampai: kirBerlakuSampai ?? null,
          status: statusFinal,
        },
      });
    } else {
      const created = await prisma.kendaraan.create({
        data: {
          ...rest,
          kirBerlakuSampai: kirBerlakuSampai ?? null,
          status: statusServisOtomatis,
        },
      });
      savedId = created.id;
    }

    if (savedId) {
      await prisma.$executeRaw`
        UPDATE kendaraan
        SET jenis_kendaraan = ${jenisKendaraan}::"JenisKendaraan"
        WHERE id = ${savedId}
      `;
    }
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return { error: "Nomor polisi tersebut sudah terdaftar." };
    }
    return { error: "Gagal menyimpan data kendaraan." };
  }

  revalidatePath("/kendaraan");
  revalidatePath("/dashboard");
  return { success: true };
}

// Soft-delete: kendaraan tidak pernah dihapus (riwayat trip harus utuh) —
// hanya dinonaktifkan agar tidak bisa dipilih di Surat Jalan.
export async function toggleKendaraanAktif(id: string, _fd: FormData) {
  await requireAdmin("kendaraan");
  const k = await prisma.kendaraan.findUnique({ where: { id } });
  if (!k || k.status === "DALAM_PERJALANAN") return;

  const statusBaru =
    k.status === "NONAKTIF" ? statusArmadaBerdasarkanServis(k) : "NONAKTIF";

  await prisma.kendaraan.update({
    where: { id },
    data: { status: statusBaru },
  });
  revalidatePath("/kendaraan");
  revalidatePath("/dashboard");
}
