"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type KategoriKas } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requirePermission, resolveWriteCabangId } from "@/lib/auth-guard";
import { extractFieldErrors } from "@/lib/utils/zod";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import { catatMutasiKasTx, KasError } from "./ledger";
import { kasManualSchema } from "./schema";

export type KasActionResult = {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function catatKasManual(input: unknown): Promise<KasActionResult> {
  let ctx;
  try {
    ctx = await requirePermission("kas_manual");
  } catch {
    return { error: "Akses ditolak: Anda tidak memiliki izin Input Kas Manual." };
  }

  const parsed = kasManualSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Periksa kembali kolom yang ditandai merah.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const {
    cabangId: requestedCabangId,
    tanggal,
    tipe,
    metodeKas,
    nominal,
    pemberi,
    penerima,
    keterangan,
  } = parsed.data;
  const cabangId = await resolveWriteCabangId(ctx, requestedCabangId);
  const kategori: KategoriKas = tipe === "MASUK" ? "MODAL_MASUK" : "LAIN_LAIN";

  try {
    await prisma.$transaction(
      async (tx) => {
        await catatMutasiKasTx(tx, {
          cabangId,
          tanggal,
          tipe,
          metodeKas,
          kategori,
          nominal,
          keterangan,
          pemberi,
          penerima,
          dibuatOleh: ctx.userId,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof KasError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mencatat transaksi kas") };
  }

  revalidatePath("/kas");
  revalidatePath("/operasional");
  revalidatePath("/dashboard");
  return { success: true };
}
