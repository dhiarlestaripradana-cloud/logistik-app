import { Prisma, type MetodeKas } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  formatTanggalID,
  formatWaktuWIB,
  parseDateOnlyUTC,
  toMoney,
} from "@/lib/utils/date";

export type RiwayatEditKasDTO = {
  id: string;
  sumber: string;
  alasanEdit: string;
  ringkasanPerubahan: string;
  nominalSebelum: number;
  nominalSesudah: number;
  editedByNama: string;
  createdAtLabel: string;
};

export type ArusKasDTO = {
  id: string;
  nomorRef: string;
  cabangId: string | null;
  cabangNama: string;
  tanggal: string;
  tanggalInput: string;
  tipe: "MASUK" | "KELUAR";
  metodeKas: "TUNAI" | "REKENING";
  kategori: string;
  nominal: number;
  keterangan: string;
  pemberi: string;
  penerima: string;
  saldoSesudah: number;
  dibuatOleh: string;
  sumber: "MANUAL" | "OPERASIONAL" | "TRIP";
  operasionalData: {
    id: string;
    jumlah: number;
    hargaSatuan: number;
    totalHarga: number;
  } | null;
  riwayatEdit: RiwayatEditKasDTO[];
};

export type FilterKas = {
  dari?: string;
  sampai?: string;
  cabangId?: string | null;
  metodeKas?: MetodeKas | null;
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
  ...(f?.metodeKas ? { metodeKas: f.metodeKas } : {}),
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
            ...(filter?.metodeKas ? { metodeKas: filter.metodeKas } : {}),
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
        operasional: {
          select: { id: true, jumlah: true, hargaSatuan: true, totalHarga: true },
        },
        perjalanan: { select: { nomorSj: true } },
        riwayatEdit: {
          include: { editedBy: { select: { nama: true } } },
          orderBy: { createdAt: "desc" },
        },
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
      tanggalInput: r.tanggal.toISOString().slice(0, 10),
      tipe: r.tipe,
      metodeKas: r.metodeKas,
      kategori: r.kategori,
      nominal: nom,
      keterangan: r.keterangan,
      pemberi: r.pemberi ?? "—",
      penerima: r.penerima ?? "—",
      saldoSesudah: running,
      dibuatOleh: r.pembuat.nama,
      sumber: r.operasional ? "OPERASIONAL" : r.perjalanan ? "TRIP" : "MANUAL",
      operasionalData: r.operasional
        ? {
            id: r.operasional.id,
            jumlah: Number(r.operasional.jumlah),
            hargaSatuan: Number(r.operasional.hargaSatuan),
            totalHarga: Number(r.operasional.totalHarga),
          }
        : null,
      riwayatEdit: r.riwayatEdit.map((h) => ({
        id: h.id,
        sumber: h.sumber,
        alasanEdit: h.alasanEdit,
        ringkasanPerubahan: h.ringkasanPerubahan,
        nominalSebelum: Number(h.nominalSebelum),
        nominalSesudah: Number(h.nominalSesudah),
        editedByNama: h.editedBy.nama,
        createdAtLabel: formatWaktuWIB(h.createdAt),
      })),
    };
  });

  // Tampilkan tanggal terbaru di baris paling atas, namun saldo berjalan tetap 100%
  // sinkron secara kronologis dengan PDF Buku Kas (aman untuk settlement backdate).
  return chronological.reverse();
}

export type SaldoDompetDTO = {
  tunai: number;
  rekening: number;
  total: number;
};

export type SaldoPerCabangDTO = {
  cabangId: string;
  kode: string;
  nama: string;
  saldo: number;
  saldoTunai: number;
  saldoRekening: number;
};

/**
 * Mengambil rincian saldo Dompet Tunai, Dompet Rekening, dan Total (per cabang / gabungan).
 */
export async function getSaldoKasDetail(
  cabangId?: string | null
): Promise<SaldoDompetDTO> {
  const agg = await prisma.arusKas.groupBy({
    by: ["tipe", "metodeKas"],
    where: cabangId ? { cabangId } : undefined,
    _sum: { nominal: true },
  });

  let tunai = 0;
  let rekening = 0;
  for (const g of agg) {
    const val = Number(g._sum.nominal ?? 0);
    const delta = g.tipe === "MASUK" ? val : -val;
    if (g.metodeKas === "REKENING") rekening += delta;
    else tunai += delta;
  }

  tunai = toMoney(tunai);
  rekening = toMoney(rekening);
  return { tunai, rekening, total: toMoney(tunai + rekening) };
}

/**
 * Mengambil saldo terkini per cabang (termasuk pecahan Tunai & Rekening).
 */
export async function getSaldoKasPerCabang(): Promise<SaldoPerCabangDTO[]> {
  const [cabangs, agg] = await Promise.all([
    prisma.cabang.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, kode: true, nama: true, isActive: true },
    }),
    prisma.arusKas.groupBy({
      by: ["cabangId", "tipe", "metodeKas"],
      _sum: { nominal: true },
    }),
  ]);

  const mapSaldo = new Map<string, { tunai: number; rekening: number }>();
  for (const g of agg) {
    if (!g.cabangId) continue;
    const cur = mapSaldo.get(g.cabangId) ?? { tunai: 0, rekening: 0 };
    const val = Number(g._sum.nominal ?? 0);
    const delta = g.tipe === "MASUK" ? val : -val;
    if (g.metodeKas === "REKENING") cur.rekening += delta;
    else cur.tunai += delta;
    mapSaldo.set(g.cabangId, cur);
  }

  return cabangs
    .map((c) => {
      const s = mapSaldo.get(c.id) ?? { tunai: 0, rekening: 0 };
      const saldoTunai = toMoney(s.tunai);
      const saldoRekening = toMoney(s.rekening);
      const saldo = toMoney(saldoTunai + saldoRekening);
      return {
        cabangId: c.id,
        kode: c.kode,
        nama: c.nama,
        isActive: c.isActive,
        saldo,
        saldoTunai,
        saldoRekening,
      };
    })
    .filter((x) => x.isActive || x.saldo !== 0)
    .map(({ cabangId, kode, nama, saldo, saldoTunai, saldoRekening }) => ({
      cabangId,
      kode,
      nama,
      saldo,
      saldoTunai,
      saldoRekening,
    }));
}

/**
 * Jika `cabangId` diberikan → total saldo cabang tersebut.
 * Jika `cabangId` null/undefined → total saldo gabungan seluruh cabang.
 */
export async function getSaldoKas(cabangId?: string | null): Promise<number> {
  const detail = await getSaldoKasDetail(cabangId);
  return detail.total;
}

export type BukuKasDTO = {
  periodeDari: string;
  periodeSampai: string;
  cabangLabel: string;
  isGabungan: boolean;
  metodeKas: "TUNAI" | "REKENING" | null;
  metodeLabel: string;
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
  cabangId?: string | null,
  metodeKas?: MetodeKas | null
): Promise<BukuKasDTO> {
  const dariDate = parseDateOnlyUTC(dari);
  const sampaiDate = parseDateOnlyUTC(sampai);
  const isGabungan = !cabangId;
  const metodeNorm: "TUNAI" | "REKENING" | null =
    metodeKas === "TUNAI" || metodeKas === "REKENING" ? metodeKas : null;
  const metodeLabel =
    metodeNorm === "TUNAI"
      ? "Dompet Tunai"
      : metodeNorm === "REKENING"
        ? "Dompet Rekening (Transfer)"
        : "Semua Dompet (Tunai & Rekening)";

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
        ...(metodeNorm ? { metodeKas: metodeNorm } : {}),
        tanggal: { lt: dariDate },
        nominal: { gt: 0 },
      },
      _sum: { nominal: true },
    }),
    prisma.arusKas.findMany({
      where: {
        ...(cabangId ? { cabangId } : {}),
        ...(metodeNorm ? { metodeKas: metodeNorm } : {}),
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
      tanggalInput: r.tanggal.toISOString().slice(0, 10),
      tipe: r.tipe,
      metodeKas: r.metodeKas,
      kategori: r.kategori,
      nominal: nom,
      keterangan: r.keterangan,
      pemberi: r.pemberi ?? "—",
      penerima: r.penerima ?? "—",
      saldoSesudah: running,
      dibuatOleh: r.pembuat.nama,
      sumber: r.operasional ? "OPERASIONAL" : r.perjalanan ? "TRIP" : "MANUAL",
      operasionalData: null,
      riwayatEdit: [],
    };
  });

  const rekap = hitungRekapBukuKas(rows, saldoAwal);

  return {
    periodeDari: dari,
    periodeSampai: sampai,
    cabangLabel,
    isGabungan,
    metodeKas: metodeNorm,
    metodeLabel,
    saldoAwal,
    ...rekap,
    rows,
  };
}
