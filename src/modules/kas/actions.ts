"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type KategoriKas } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  requirePermission,
  requireSuperAdmin,
  resolveWriteCabangId,
} from "@/lib/auth-guard";
import { extractFieldErrors } from "@/lib/utils/zod";
import { pesanErrorPrisma } from "@/lib/prisma-error";
import { formatRupiah, formatTanggalID, toMoney } from "@/lib/utils/date";
import {
  catatMutasiKasTx,
  KasError,
  rehitungSaldoDompetTerkaitTx,
} from "./ledger";
import {
  editKasManualSchema,
  kasManualSchema,
  METODE_KAS_LABEL,
} from "./schema";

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

export async function editKasManual(input: unknown): Promise<KasActionResult> {
  let ctx;
  try {
    ctx = await requireSuperAdmin();
  } catch {
    return { error: "Akses ditolak: hanya Super Admin yang dapat mengedit transaksi kas." };
  }

  const parsed = editKasManualSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Periksa kembali kolom yang ditandai merah.",
      fieldErrors: extractFieldErrors(parsed.error),
    };
  }

  const {
    id,
    cabangId: requestedCabangId,
    tanggal,
    tipe,
    metodeKas,
    nominal: rawNominal,
    pemberi,
    penerima,
    keterangan,
    alasanEdit,
  } = parsed.data;
  const nominal = toMoney(rawNominal);
  const kategori: KategoriKas = tipe === "MASUK" ? "MODAL_MASUK" : "LAIN_LAIN";

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.arusKas.findUnique({
          where: { id },
          include: {
            cabang: { select: { nama: true } },
            operasional: { select: { id: true } },
            perjalanan: { select: { nomorSj: true } },
          },
        });

        if (!existing) {
          throw new KasError("Transaksi kas tidak ditemukan.");
        }
        if (existing.perjalananId || existing.perjalanan) {
          throw new KasError(
            "Transaksi Settlement Trip terhubung dengan Surat Jalan dan tidak dapat diedit dari Buku Kas."
          );
        }
        if (existing.operasional) {
          throw new KasError(
            "Transaksi ini berasal dari Operasional Kantor; gunakan form edit Operasional Kantor."
          );
        }

        const targetCabangId =
          requestedCabangId ||
          existing.cabangId ||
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
        const oldNominal = toMoney(Number(existing.nominal));
        const oldPemberi = existing.pemberi ?? "";
        const oldPenerima = existing.penerima ?? "";

        const diffs: string[] = [];
        if (oldNominal !== nominal) {
          diffs.push(`Nominal: ${formatRupiah(oldNominal)} → ${formatRupiah(nominal)}`);
        }
        if (existing.tipe !== tipe) {
          diffs.push(`Tipe: ${existing.tipe} → ${tipe}`);
        }
        if (existing.metodeKas !== metodeKas) {
          diffs.push(
            `Dompet: ${METODE_KAS_LABEL[existing.metodeKas]} → ${METODE_KAS_LABEL[metodeKas]}`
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
        if (oldPemberi !== pemberi) {
          diffs.push(`Pemberi: ${oldPemberi || "—"} → ${pemberi}`);
        }
        if (oldPenerima !== penerima) {
          diffs.push(`Penerima: ${oldPenerima || "—"} → ${penerima}`);
        }
        if (existing.keterangan !== keterangan) {
          diffs.push(`Keterangan diubah`);
        }

        if (diffs.length === 0) {
          throw new KasError("Tidak ada perubahan data untuk disimpan.");
        }

        await tx.arusKas.update({
          where: { id: existing.id },
          data: {
            cabangId: targetCabangId,
            tanggal,
            tipe,
            metodeKas,
            kategori,
            nominal,
            pemberi,
            penerima,
            keterangan,
          },
        });

        await rehitungSaldoDompetTerkaitTx(tx, [
          { cabangId: existing.cabangId, metodeKas: existing.metodeKas },
          { cabangId: targetCabangId, metodeKas },
        ]);

        await tx.riwayatEditKas.create({
          data: {
            arusKasId: existing.id,
            sumber: "MANUAL",
            alasanEdit,
            ringkasanPerubahan: diffs.join(" · "),
            nominalSebelum: oldNominal,
            nominalSesudah: nominal,
            metodeKasSebelum: existing.metodeKas,
            metodeKasSesudah: metodeKas,
            tipeSebelum: existing.tipe,
            tipeSesudah: tipe,
            editedById: ctx.userId,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (e) {
    if (e instanceof KasError) return { error: e.message };
    return { error: pesanErrorPrisma(e, "mengedit transaksi kas") };
  }

  revalidatePath("/kas");
  revalidatePath("/operasional");
  revalidatePath("/dashboard");
  return { success: true };
}
