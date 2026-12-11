"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import {
  requirePermission,
  requireSuperAdmin,
  resolveWriteCabangId,
} from "@/lib/auth-guard";
import type { ActionState } from "@/lib/action-state";
import { formatRupiah, formatTanggalID, toMoney } from "@/lib/utils/date";
import { extractFieldErrors } from "@/lib/utils/zod";
import {
  catatMutasiKasTx,
  KasError,
  rehitungSaldoDompetTerkaitTx,
} from "@/modules/kas/ledger";
import { METODE_KAS_LABEL } from "@/modules/kas/schema";
import { editOperasionalSchema, operasionalSchema } from "./schema";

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

export type OperasionalEditResult = {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function editPengeluaranOperasional(
  input: unknown
): Promise<OperasionalEditResult> {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    return {
      error: "Akses ditolak: hanya Super Admin yang dapat mengedit pengeluaran operasional.",
    };
  }

  const parsed = editOperasionalSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Periksa kembali kolom yang ditandai merah.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const {
    operasionalId,
    cabangId: requestedCabangId,
    tanggal,
    metodeKas,
    keterangan,
    penerima,
    jumlah,
    hargaSatuan,
    alasanEdit,
  } = parsed.data;
  const totalHarga = toMoney(jumlah * hargaSatuan);

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.operasionalLain.findUnique({
          where: { id: operasionalId },
          include: {
            cabang: { select: { nama: true } },
            arusKas: true,
          },
        });

        if (!existing || !existing.arusKas) {
          throw new KasError("Data pengeluaran operasional tidak ditemukan.");
        }

        const targetCabangId =
          requestedCabangId ||
          existing.cabangId ||
          existing.arusKas.cabangId ||
          (await resolveWriteCabangId(ctx, undefined));

        let newCabangNama = existing.cabang?.nama ?? "Bekasi";
        if (targetCabangId !== existing.cabangId) {
          const cb = await tx.cabang.findUnique({
            where: { id: targetCabangId },
            select: { nama: true },
          });
          if (!cb) throw new KasError("Cabang tujuan tidak ditemukan.");
          newCabangNama = cb.nama;
        }

        const oldTanggalIso = existing.tanggal.toISOString().slice(0, 10);
        const newTanggalIso = tanggal.toISOString().slice(0, 10);
        const oldJumlah = Number(existing.jumlah);
        const oldHargaSatuan = toMoney(Number(existing.hargaSatuan));
        const oldTotal = toMoney(Number(existing.totalHarga));
        const oldMetode = existing.arusKas.metodeKas;
        const oldPenerima = existing.arusKas.penerima ?? "";

        const diffs: string[] = [];
        if (oldTotal !== totalHarga) {
          diffs.push(`Total: ${formatRupiah(oldTotal)} → ${formatRupiah(totalHarga)}`);
        }
        if (oldJumlah !== jumlah) {
          diffs.push(
            `Qty: ${oldJumlah.toLocaleString("id-ID")} → ${jumlah.toLocaleString("id-ID")}`
          );
        }
        if (oldHargaSatuan !== toMoney(hargaSatuan)) {
          diffs.push(
            `Harga Satuan: ${formatRupiah(oldHargaSatuan)} → ${formatRupiah(hargaSatuan)}`
          );
        }
        if (oldMetode !== metodeKas) {
          diffs.push(
            `Metode: ${METODE_KAS_LABEL[oldMetode]} → ${METODE_KAS_LABEL[metodeKas]}`
          );
        }
        if (oldTanggalIso !== newTanggalIso) {
          diffs.push(
            `Tanggal: ${formatTanggalID(existing.tanggal)} → ${formatTanggalID(tanggal)}`
          );
        }
        if (existing.cabangId !== targetCabangId) {
          diffs.push(`Cabang: ${existing.cabang?.nama ?? "Bekasi"} → ${newCabangNama}`);
        }
        if (oldPenerima !== penerima) {
          diffs.push(`Penerima: ${oldPenerima || "—"} → ${penerima}`);
        }
        if (existing.keterangan !== keterangan) {
          diffs.push("Keterangan diubah");
        }

        if (diffs.length === 0) {
          throw new KasError("Tidak ada perubahan data untuk disimpan.");
        }

        await tx.operasionalLain.update({
          where: { id: existing.id },
          data: {
            cabangId: targetCabangId,
            tanggal,
            metodeKas,
            keterangan,
            jumlah,
            hargaSatuan,
            totalHarga,
          },
        });

        await tx.arusKas.update({
          where: { id: existing.arusKasId },
          data: {
            cabangId: targetCabangId,
            tanggal,
            metodeKas,
            nominal: totalHarga,
            keterangan,
            penerima,
          },
        });

        await rehitungSaldoDompetTerkaitTx(tx, [
          { cabangId: existing.arusKas.cabangId, metodeKas: oldMetode },
          { cabangId: targetCabangId, metodeKas },
        ]);

        await tx.riwayatEditKas.create({
          data: {
            arusKasId: existing.arusKasId,
            sumber: "OPERASIONAL",
            alasanEdit,
            ringkasanPerubahan: diffs.join(" · "),
            nominalSebelum: oldTotal,
            nominalSesudah: totalHarga,
            metodeKasSebelum: oldMetode,
            metodeKasSesudah: metodeKas,
            tipeSebelum: existing.arusKas.tipe,
            tipeSesudah: existing.arusKas.tipe,
            editedById: ctx.userId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof KasError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mengedit pengeluaran operasional") };
  }

  revalidatePath("/operasional");
  revalidatePath("/kas");
  revalidatePath("/dashboard");
  return { success: true };
}
