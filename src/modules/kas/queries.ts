import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatTanggalID, parseDateOnlyUTC, toMoney } from "@/lib/utils/date";
import { ORDER_KAS_TERBARU } from "./ledger";

export type ArusKasDTO = {
  id: string;
  nomorRef: string;
  tanggal: string;
  tipe: "MASUK" | "KELUAR";
  kategori: string;
  nominal: number;
  keterangan: string;
  pemberi: string;
  penerima: string;
  saldoSesudah: number;
  dibuatOleh: string;
  sumber: "MANUAL" | "OPERASIONAL" | "TRIP";
};

export type FilterKas = { dari?: string; sampai?: string };

const rentangTanggal = (f?: FilterKas): Prisma.ArusKasWhereInput =>
  f?.dari || f?.sampai
    ? {
        tanggal: {
          ...(f.dari ? { gte: parseDateOnlyUTC(f.dari) } : {}),
          ...(f.sampai ? { lte: parseDateOnlyUTC(f.sampai) } : {}),
        },
      }
    : {};

// =====================================================================
//  PURE HELPER: Kalkulasi Rekap Buku Kas (Net vs Gross)
//  Rumus Utama: Pengeluaran Bersih = Total Keluar - Uang Kembali Driver
// =====================================================================
export type RekapKasPeriode = {
  totalMasukKotor: number;
  totalKeluarKotor: number;
  totalPengembalianTrip: number;
  totalMasuk: number;  // Pemasukan Bersih (Modal Masuk Murni)
  totalKeluar: number; // Pengeluaran Bersih (Kasbon - Uang Kembali + Operasional)
  saldoAkhir: number;
};

export function hitungRekapBukuKas(
  rows: ArusKasDTO[],
  saldoAwal: number
): RekapKasPeriode {
  const totalMasukKotor = toMoney(
    rows.filter((r) => r.tipe === "MASUK").reduce((sum, r) => sum + r.nominal, 0)
  );

  const totalKeluarKotor = toMoney(
    rows.filter((r) => r.tipe === "KELUAR").reduce((sum, r) => sum + r.nominal, 0)
  );

  // Uang kembalian sisa kasbon dari sopir (MASUK dari SETTLEMENT_TRIP)
  // Bukan pemasukan perusahaan, melainkan pengurang pengeluaran kasbon
  const totalPengembalianTrip = toMoney(
    rows
      .filter((r) => r.tipe === "MASUK" && r.kategori === "SETTLEMENT_TRIP")
      .reduce((sum, r) => sum + r.nominal, 0)
  );

  const totalMasuk = toMoney(totalMasukKotor - totalPengembalianTrip);
  const totalKeluar = toMoney(totalKeluarKotor - totalPengembalianTrip);
  const saldoAkhir = toMoney(saldoAwal + totalMasuk - totalKeluar);

  return {
    totalMasukKotor,
    totalKeluarKotor,
    totalPengembalianTrip,
    totalMasuk,
    totalKeluar,
    saldoAkhir,
  };
}

// =====================================================================
//  QUERIES
// =====================================================================
export async function getArusKasList(filter?: FilterKas): Promise<ArusKasDTO[]> {
  const rows = await prisma.arusKas.findMany({
    where: {
      ...rentangTanggal(filter),
      nominal: { gt: 0 },
    },
    include: {
      pembuat: { select: { nama: true } },
      operasional: { select: { id: true } },
      perjalanan: { select: { nomorSj: true } },
    },
    orderBy: ORDER_KAS_TERBARU,
  });

  return rows.map((r) => ({
    id: r.id,
    nomorRef: r.nomorRef,
    tanggal: formatTanggalID(r.tanggal),
    tipe: r.tipe,
    kategori: r.kategori,
    nominal: Number(r.nominal),
    keterangan: r.keterangan,
    pemberi: r.pemberi ?? "—",
    penerima: r.penerima ?? "—",
    saldoSesudah: Number(r.saldoSesudah),
    dibuatOleh: r.pembuat.nama,
    sumber: r.operasional ? "OPERASIONAL" : r.perjalanan ? "TRIP" : "MANUAL",
  }));
}

export async function getSaldoKas(): Promise<number> {
  const last = await prisma.arusKas.findFirst({
    orderBy: ORDER_KAS_TERBARU,
    select: { saldoSesudah: true },
  });
  return last ? Number(last.saldoSesudah) : 0;
}

export type BukuKasDTO = {
  periodeDari: string;
  periodeSampai: string;
  saldoAwal: number;
  totalMasuk: number;
  totalKeluar: number;
  totalMasukKotor: number;
  totalKeluarKotor: number;
  totalPengembalianTrip: number;
  saldoAkhir: number;
  rows: ArusKasDTO[];
};

export async function getBukuKas(dari: string, sampai: string): Promise<BukuKasDTO> {
  const dariDate = parseDateOnlyUTC(dari);

  const [sebelum, rowsDesc] = await Promise.all([
    prisma.arusKas.findFirst({
      where: { tanggal: { lt: dariDate } },
      orderBy: ORDER_KAS_TERBARU,
      select: { saldoSesudah: true },
    }),
    getArusKasList({ dari, sampai }),
  ]);

  const rows = [...rowsDesc].reverse(); // Urut kronologis untuk pembukuan
  const saldoAwal = sebelum ? Number(sebelum.saldoSesudah) : 0;
  const rekap = hitungRekapBukuKas(rows, saldoAwal);

  return {
    periodeDari: dari,
    periodeSampai: sampai,
    saldoAwal,
    ...rekap,
    rows,
  };
}
