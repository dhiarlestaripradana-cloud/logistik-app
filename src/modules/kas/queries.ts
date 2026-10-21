import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatTanggalID } from "@/lib/utils/date";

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

const toMoney = (n: number): number => Math.round(n * 100) / 100;

const rentangTanggal = (f?: FilterKas): Prisma.ArusKasWhereInput =>
  f?.dari || f?.sampai
    ? {
        tanggal: {
          ...(f.dari ? { gte: new Date(f.dari) } : {}),
          ...(f.sampai ? { lte: new Date(f.sampai) } : {}),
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
      // Sembunyikan baris sampah Rp 0 (data historis) tanpa merusak saldo berjalan
      nominal: { gt: 0 },
    },
    include: {
      pembuat: { select: { nama: true } },
      operasional: { select: { id: true } },
      perjalanan: { select: { nomorSj: true } },
    },
    orderBy: [{ createdAt: "desc" }, { nomorRef: "desc" }],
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
    orderBy: [{ createdAt: "desc" }, { nomorRef: "desc" }],
    select: { saldoSesudah: true },
  });
  return last ? Number(last.saldoSesudah) : 0;
}

export type BukuKasDTO = {
  periodeDari: string;
  periodeSampai: string;
  saldoAwal: number;
  totalMasuk: number;            // Pemasukan Bersih (Modal Murni)
  totalKeluar: number;           // Pengeluaran Bersih (Kasbon - Uang Kembali)
  totalMasukKotor: number;       // Mutasi Debit Tabel
  totalKeluarKotor: number;      // Mutasi Kredit Tabel
  totalPengembalianTrip: number; // Total Sisa Uang Jalan yang Dikembalikan Driver
  saldoAkhir: number;
  rows: ArusKasDTO[];
};

export async function getBukuKas(dari: string, sampai: string): Promise<BukuKasDTO> {
  const dariDate = new Date(dari);

  const [sebelum, rowsDesc] = await Promise.all([
    prisma.arusKas.findFirst({
      where: { tanggal: { lt: dariDate } },
      orderBy: [{ createdAt: "desc" }, { nomorRef: "desc" }],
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