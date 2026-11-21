"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type KategoriKas } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth-guard";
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
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = kasManualSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Periksa kembali kolom yang ditandai merah.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const { tanggal, tipe, nominal, pemberi, penerima, keterangan } = parsed.data;
  const kategori: KategoriKas = tipe === "MASUK" ? "MODAL_MASUK" : "LAIN_LAIN";

  try {
    await prisma.$transaction(
      async (tx) => {
        await catatMutasiKasTx(tx, {
          tanggal,
          tipe,
          kategori,
          nominal,
          keterangan,
          pemberi,
          penerima,
          dibuatOleh: session.user.id,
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
