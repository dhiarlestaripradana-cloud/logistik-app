"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import { requirePermission, resolveWriteCabangId } from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { toMoney } from "@/lib/utils/date";
import { catatMutasiKasTx, KasError } from "@/modules/kas/ledger";
import { operasionalSchema } from "./schema";

export async function catatPengeluaranOperasional(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let ctx;
  try {
    ctx = await requirePermission("operasional");
  } catch {
    return { error: "Akses ditolak." };
  }

  const parsed = operasionalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors[0].message };

  const {
    cabangId: requestedCabangId,
    tanggal,
    metodeKas,
    keterangan,
    penerima,
    jumlah,
    hargaSatuan,
  } = parsed.data;
  const cabangId = await resolveWriteCabangId(ctx, requestedCabangId);
  const totalHarga = toMoney(jumlah * hargaSatuan);

  try {
    await prisma.$transaction(
      async (tx) => {
        const kas = await catatMutasiKasTx(tx, {
          cabangId,
          tanggal,
          tipe: "KELUAR",
          metodeKas,
          kategori: "OPERASIONAL_LAIN",
          nominal: totalHarga,
          keterangan,
          pemberi: "Kas Perusahaan",
          penerima,
          dibuatOleh: ctx.userId,
        });

        await tx.operasionalLain.create({
          data: {
            cabangId,
            tanggal,
            userId: ctx.userId,
            keterangan,
            jumlah,
            hargaSatuan,
            totalHarga,
            metodeKas,
            arusKasId: kas.id,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof KasError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mencatat pengeluaran") };
  }

  revalidatePath("/operasional");
  revalidatePath("/kas");
  revalidatePath("/dashboard");
  return { success: true };
}
