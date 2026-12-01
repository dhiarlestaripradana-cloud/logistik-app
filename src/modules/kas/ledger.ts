import type { KategoriKas, Prisma, TipeKas } from "@prisma/client";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { generateNomor } from "@/lib/utils/nomor";

export class KasError extends Error {}

export const ORDER_KAS_TERBARU: Prisma.ArusKasOrderByWithRelationInput[] = [
  { createdAt: "desc" },
  { nomorRef: "desc" },
];

/**
 * Ambil saldo kas terakhir untuk cabang tertentu di dalam transaksi.
 * Setiap cabang memiliki rantai saldo (`saldoSesudah`) independen.
 */
export async function ambilSaldoTerakhirTx(
  tx: Prisma.TransactionClient,
  cabangId: string
): Promise<number> {
  const last = await tx.arusKas.findFirst({
    where: { cabangId },
    orderBy: ORDER_KAS_TERBARU,
    select: { saldoSesudah: true },
  });
  return last ? Number(last.saldoSesudah) : 0;
}

/**
 * Helper terpusat untuk mencatat mutasi ArusKas (append-only) per cabang.
 * Menjamin perhitungan `saldoSesudah` independen per cabang, validasi saldo cukup,
 * serta penomoran `KAS/YYYY/MM/####` selalu konsisten di seluruh modul.
 */
export async function catatMutasiKasTx(
  tx: Prisma.TransactionClient,
  args: {
    cabangId: string;
    tanggal: Date;
    tipe: TipeKas;
    kategori: KategoriKas;
    nominal: number;
    keterangan: string;
    pemberi: string | null;
    penerima: string | null;
    dibuatOleh: string;
    perjalananId?: string | null;
    pesanSaldoKurang?: string;
  }
) {
  const nom = toMoney(args.nominal);
  const saldo = await ambilSaldoTerakhirTx(tx, args.cabangId);

  if (args.tipe === "KELUAR" && saldo < nom) {
    throw new KasError(
      args.pesanSaldoKurang ??
        `Saldo kas cabang tidak mencukupi. Saldo saat ini ${formatRupiah(saldo)}, ` +
          `pengeluaran ${formatRupiah(nom)}.`
    );
  }

  const nomorRef = await generateNomor(tx, "KAS");
  const saldoSesudah = toMoney(args.tipe === "MASUK" ? saldo + nom : saldo - nom);

  return tx.arusKas.create({
    data: {
      nomorRef,
      cabangId: args.cabangId,
      tanggal: args.tanggal,
      tipe: args.tipe,
      kategori: args.kategori,
      nominal: nom,
      keterangan: args.keterangan,
      pemberi: args.pemberi,
      penerima: args.penerima,
      perjalananId: args.perjalananId ?? null,
      saldoSesudah,
      dibuatOleh: args.dibuatOleh,
    },
  });
}
