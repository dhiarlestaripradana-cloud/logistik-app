"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import {
  assertCabangAccess,
  requirePermission,
  resolveWriteCabangId,
} from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { generateNomor } from "@/lib/utils/nomor";
import { sjEksternalSchema } from "./schema";

export async function buatSjEksternal(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let ctx;
  try {
    ctx = await requirePermission("sj_eksternal");
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = sjEksternalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const d = parsed.data;
  const cabangId = await resolveWriteCabangId(ctx, d.cabangId);

  try {
    await prisma.$transaction(
      async (tx) => {
        const cust = await tx.customer.findUnique({
          where: { id: d.customerId },
          select: { isActive: true },
        });
        if (!cust || !cust.isActive) {
          throw new Error("Customer tujuan tidak ditemukan atau sudah nonaktif.");
        }

        const nomorSj = await generateNomor(tx, "SJ-EXT");
        await tx.suratJalanEksternal.create({
          data: {
            nomorSj,
            cabangId,
            tanggal: d.tanggal,
            kategoriPengirim: d.kategoriPengirim,
            namaPengirim: d.namaPengirim,
            customerId: d.customerId,
            keteranganBarang: d.keteranganBarang,
            status: "DIBAWA",
            dibuatOleh: ctx.userId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("Customer tujuan")) {
      return { error: e.message };
    }
    return { error: pesanErrorPrisma(e, "membuat Surat Jalan Eksternal") };
  }

  revalidatePath("/surat-jalan-eksternal");
  return { success: true };
}

// Tandai dokumen sudah kembali ke kantor (ACC) — DIBAWA → DIKEMBALIKAN.
export async function tandaiKembali(id: string): Promise<ActionState> {
  let ctx;
  try {
    ctx = await requirePermission("sj_eksternal");
  } catch {
    return { error: "Akses ditolak." };
  }

  const existing = await prisma.suratJalanEksternal.findUnique({
    where: { id },
    select: { id: true, cabangId: true, status: true },
  });
  if (!existing) {
    return { error: "Dokumen tidak ditemukan." };
  }
  try {
    assertCabangAccess(ctx, existing.cabangId);
  } catch (err) {
    return { error: (err as Error).message };
  }

  const hasil = await prisma.suratJalanEksternal.updateMany({
    where: { id, status: "DIBAWA" },
    data: { status: "DIKEMBALIKAN", dikembalikanAt: new Date() },
  });
  if (hasil.count === 0) {
    return { error: "Dokumen tidak ditemukan atau sudah ditandai kembali." };
  }

  revalidatePath("/surat-jalan-eksternal");
  return { success: true };
}
