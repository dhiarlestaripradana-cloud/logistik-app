import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatTanggalID, parseDateOnlyUTC, toMoney } from "@/lib/utils/date";
import { ORDER_KAS_TERBARU } from "./ledger";

export type ArusKasDTO = {
  id: string;
  nomorRef: string;
  cabangId: string | null;
  cabangNama: string;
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

export type FilterKas = {
  dari?: string;
  sampai?: string;
  cabangId?: string | null;
};

const rentangTanggal = (f?: FilterKas): Prisma.ArusKasWhereInput => ({
  ...(f?.dari || f?.sampai
    ? {
        tanggal: {
          ...(f.dari ? { gte: parseDateOnlyUTC(f.dari) } : {}),
          ...(f.sampai ? { lte: parseDateOnlyUTC(f.sampai) } : {}),
        },
      }
    : {}),
  ...(f?.cabangId ? { cabangId: f.cabangId } : {}),
});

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
  const dariDate = filter?.dari ? parseDateOnlyUTC(filter.dari) : null;

  const [aggSebelum, rawRows] = await Promise.all([
    dariDate
      ? prisma.arusKas.groupBy({
          by: ["tipe"],
          where: {
            ...(filter?.cabangId ? { cabangId: filter.cabangId } : {}),
            tanggal: { lt: dariDate },
            nominal: { gt: 0 },
          },
          _sum: { nominal: true },
        })
      : Promise.resolve([]),
    prisma.arusKas.findMany({
      where: {
        ...rentangTanggal(filter),
        nominal: { gt: 0 },
      },
      include: {
        cabang: { select: { nama: true } },
        pembuat: { select: { nama: true } },
        operasional: { select: { id: true } },
        perjalanan: { select: { nomorSj: true } },
      },
      orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }, { nomorRef: "asc" }],
    }),
  ]);

  let masukSebelum = 0;
  let keluarSebelum = 0;
  for (const g of aggSebelum) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.tipe === "MASUK") masukSebelum += val;
    else keluarSebelum += val;
  }

  let running = toMoney(masukSebelum - keluarSebelum);
  const chronological: ArusKasDTO[] = rawRows.map((r) => {
    const nom = Number(r.nominal);
    running = toMoney(r.tipe === "MASUK" ? running + nom : running - nom);
    return {
      id: r.id,
      nomorRef: r.nomorRef,
      cabangId: r.cabangId,
      cabangNama: r.cabang?.nama ?? "Bekasi",
      tanggal: formatTanggalID(r.tanggal),
      tipe: r.tipe,
      kategori: r.kategori,
      nominal: nom,
      keterangan: r.keterangan,
      pemberi: r.pemberi ?? "—",
      penerima: r.penerima ?? "—",
      saldoSesudah: running,
      dibuatOleh: r.pembuat.nama,
      sumber: r.operasional ? "OPERASIONAL" : r.perjalanan ? "TRIP" : "MANUAL",
    };
  });

  // Tampilkan tanggal terbaru di baris paling atas, namun saldo berjalan tetap 100%
  // sinkron secara kronologis dengan PDF Buku Kas (aman untuk settlement backdate).
  return chronological.reverse();
}

export type SaldoPerCabangDTO = {
  cabangId: string;
  kode: string;
  nama: string;
  saldo: number;
};

/**
 * Mengambil saldo terkini per cabang (hanya cabang aktif + cabang yg punya saldo).
 */
export async function getSaldoKasPerCabang(): Promise<SaldoPerCabangDTO[]> {
  const cabangs = await prisma.cabang.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, kode: true, nama: true, isActive: true },
  });

  const hasil = await Promise.all(
    cabangs.map(async (c) => {
      const last = await prisma.arusKas.findFirst({
        where: { cabangId: c.id },
        orderBy: ORDER_KAS_TERBARU,
        select: { saldoSesudah: true },
      });
      return {
        cabangId: c.id,
        kode: c.kode,
        nama: c.nama,
        isActive: c.isActive,
        saldo: last ? Number(last.saldoSesudah) : 0,
      };
    })
  );

  return hasil
    .filter((x) => x.isActive || x.saldo !== 0)
    .map(({ cabangId, kode, nama, saldo }) => ({ cabangId, kode, nama, saldo }));
}

/**
 * Jika `cabangId` diberikan → saldo cabang tersebut.
 * Jika `cabangId` null/undefined → total saldo gabungan seluruh cabang.
 */
export async function getSaldoKas(cabangId?: string | null): Promise<number> {
  if (cabangId) {
    const last = await prisma.arusKas.findFirst({
      where: { cabangId },
      orderBy: ORDER_KAS_TERBARU,
      select: { saldoSesudah: true },
    });
    return last ? Number(last.saldoSesudah) : 0;
  }

  const perCabang = await getSaldoKasPerCabang();
  return toMoney(perCabang.reduce((sum, c) => sum + c.saldo, 0));
}

export type BukuKasDTO = {
  periodeDari: string;
  periodeSampai: string;
  cabangLabel: string;
  isGabungan: boolean;
  saldoAwal: number;
  totalMasuk: number;
  totalKeluar: number;
  totalMasukKotor: number;
  totalKeluarKotor: number;
  totalPengembalianTrip: number;
  saldoAkhir: number;
  rows: ArusKasDTO[];
};

export async function getBukuKas(
  dari: string,
  sampai: string,
  cabangId?: string | null
): Promise<BukuKasDTO> {
  const dariDate = parseDateOnlyUTC(dari);
  const sampaiDate = parseDateOnlyUTC(sampai);
  const isGabungan = !cabangId;

  let cabangLabel = "Semua Cabang (Gabungan)";
  if (cabangId) {
    const cabang = await prisma.cabang.findUnique({
      where: { id: cabangId },
      select: { nama: true },
    });
    cabangLabel = cabang ? `Cabang ${cabang.nama}` : "Cabang";
  }

  // Hitung Saldo Awal Periode murni dari agregasi (MASUK - KELUAR) untuk tanggal < dariDate
  // agar tetap 100% akurat sekalipun terdapat transaksi nota mundur tanggal (backdate).
  const [aggSebelum, rawRows] = await Promise.all([
    prisma.arusKas.groupBy({
      by: ["tipe"],
      where: {
        ...(cabangId ? { cabangId } : {}),
        tanggal: { lt: dariDate },
        nominal: { gt: 0 },
      },
      _sum: { nominal: true },
    }),
    prisma.arusKas.findMany({
      where: {
        ...(cabangId ? { cabangId } : {}),
        tanggal: { gte: dariDate, lte: sampaiDate },
        nominal: { gt: 0 },
      },
      include: {
        cabang: { select: { nama: true } },
        pembuat: { select: { nama: true } },
        operasional: { select: { id: true } },
        perjalanan: { select: { nomorSj: true } },
      },
      orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }, { nomorRef: "asc" }],
    }),
  ]);

  let masukSebelum = 0;
  let keluarSebelum = 0;
  for (const g of aggSebelum) {
    const val = Number(g._sum.nominal ?? 0);
    if (g.tipe === "MASUK") masukSebelum += val;
    else keluarSebelum += val;
  }
  const saldoAwal = toMoney(masukSebelum - keluarSebelum);

  let running = saldoAwal;
  const rows: ArusKasDTO[] = rawRows.map((r) => {
    const nom = Number(r.nominal);
    running = toMoney(r.tipe === "MASUK" ? running + nom : running - nom);
    return {
      id: r.id,
      nomorRef: r.nomorRef,
      cabangId: r.cabangId,
      cabangNama: r.cabang?.nama ?? "Bekasi",
      tanggal: formatTanggalID(r.tanggal),
      tipe: r.tipe,
      kategori: r.kategori,
      nominal: nom,
      keterangan: r.keterangan,
      pemberi: r.pemberi ?? "—",
      penerima: r.penerima ?? "—",
      saldoSesudah: running,
      dibuatOleh: r.pembuat.nama,
      sumber: r.operasional ? "OPERASIONAL" : r.perjalanan ? "TRIP" : "MANUAL",
    };
  });

  const rekap = hitungRekapBukuKas(rows, saldoAwal);

  return {
    periodeDari: dari,
    periodeSampai: sampai,
    cabangLabel,
    isGabungan,
    saldoAwal,
    ...rekap,
    rows,
  };
}
