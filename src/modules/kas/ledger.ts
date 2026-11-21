import type { KategoriKas, Prisma, TipeKas } from "@prisma/client";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { generateNomor } from "@/lib/utils/nomor";

export class KasError extends Error {}

export const ORDER_KAS_TERBARU: Prisma.ArusKasOrderByWithRelationInput[] = [
  { createdAt: "desc" },
  { nomorRef: "desc" },
];

/**
 * Ambil saldo kas terakhir di dalam transaksi.
 * Wajib menyertakan tie-breaker `nomorRef: "desc"` karena settlement trip
 * dapat menulis 2 baris ArusKas pada milidetik `createdAt` yang sama.
 */
export async function ambilSaldoTerakhirTx(
  tx: Prisma.TransactionClient
): Promise<number> {
  const last = await tx.arusKas.findFirst({
    orderBy: ORDER_KAS_TERBARU,
    select: { saldoSesudah: true },
  });
  return last ? Number(last.saldoSesudah) : 0;
}

/**
 * Helper terpusat untuk mencatat mutasi ArusKas (append-only) di dalam transaksi.
 * Menjamin perhitungan `saldoSesudah`, validasi saldo cukup untuk pengeluaran,
 * serta penomoran `KAS/YYYY/MM/####` selalu konsisten di seluruh modul.
 */
export async function catatMutasiKasTx(
  tx: Prisma.TransactionClient,
  args: {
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
  const saldo = await ambilSaldoTerakhirTx(tx);

  if (args.tipe === "KELUAR" && saldo < nom) {
    throw new KasError(
      args.pesanSaldoKurang ??
        `Saldo kas tidak mencukupi. Saldo saat ini ${formatRupiah(saldo)}, ` +
          `pengeluaran ${formatRupiah(nom)}.`
    );
  }

  const nomorRef = await generateNomor(tx, "KAS");
  const saldoSesudah = toMoney(args.tipe === "MASUK" ? saldo + nom : saldo - nom);

  return tx.arusKas.create({
    data: {
      nomorRef,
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
