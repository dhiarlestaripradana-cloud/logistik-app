import type { KategoriKas, MetodeKas, Prisma, TipeKas } from "@prisma/client";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { generateNomor } from "@/lib/utils/nomor";

export class KasError extends Error {}

export const ORDER_KAS_TERBARU: Prisma.ArusKasOrderByWithRelationInput[] = [
  { createdAt: "desc" },
  { nomorRef: "desc" },
];

/**
 * Ambil saldo kas terakhir untuk cabang & dompet tertentu (TUNAI / REKENING)
 * di dalam transaksi. Setiap pasangan (cabangId, metodeKas) memiliki saldo independen.
 */
export async function ambilSaldoTerakhirTx(
  tx: Prisma.TransactionClient,
  cabangId: string,
  metodeKas: MetodeKas = "TUNAI"
): Promise<number> {
  const agg = await tx.arusKas.groupBy({
    by: ["tipe"],
    where: { cabangId, metodeKas },
    _sum: { nominal: true },
  });
  let masuk = 0;
  let keluar = 0;
  for (const g of agg) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.tipe === "MASUK") masuk += val;
    else keluar += val;
  }
  return toMoney(masuk - keluar);
}

/**
 * Helper terpusat untuk mencatat mutasi ArusKas (append-only) per cabang & per dompet.
 * Menjamin perhitungan `saldoSesudah` independen per (cabang, dompet), validasi saldo cukup,
 * serta penomoran `KAS/YYYY/MM/####` selalu konsisten di seluruh modul.
 */
export async function catatMutasiKasTx(
  tx: Prisma.TransactionClient,
  args: {
    cabangId: string;
    tanggal: Date;
    tipe: TipeKas;
    metodeKas?: MetodeKas;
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
  const metodeKas: MetodeKas = args.metodeKas ?? "TUNAI";
  const labelDompet = metodeKas === "REKENING" ? "Dompet Rekening" : "Dompet Tunai";
  const saldo = await ambilSaldoTerakhirTx(tx, args.cabangId, metodeKas);

  if (args.tipe === "KELUAR" && saldo < nom) {
    throw new KasError(
      args.pesanSaldoKurang ??
        `Saldo ${labelDompet} cabang tidak mencukupi. Saldo ${labelDompet} saat ini ${formatRupiah(saldo)}, ` +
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
      metodeKas,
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
