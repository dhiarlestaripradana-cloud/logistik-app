import dayjs from "dayjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { evaluasiEfisiensiBbm } from "@/lib/utils/armada";
import { formatTanggalID, formatWaktuWIB, toMoney, TZ_WIB } from "@/lib/utils/date";

// =====================================================================
//  PURE HELPER: Kalkulasi Rekonsiliasi Kas Trip (Single Source of Truth)
//  Dipakai bersama oleh getDetailVerifikasi (UI review) & setujuiSettlement
//  (eksekusi transaksi database) agar angka di layar 100% identik dengan
//  mutasi yang dicatat ke Buku Kas.
// =====================================================================
export interface HasilRekonsiliasiTrip {
  uangJalan: number;
  komitmenDibawa: number;
  komitmenTerkirim: number;
  totalBiayaDriver: number;
  totalTunaiDibawa: number;
  totalRealisasi: number;
  selisih: number;
}

export function hitungRekonsiliasiTrip(
  uangJalanInput: Prisma.Decimal | number,
  tujuanList: Array<{
    uangSatpam: Prisma.Decimal | number;
    uangGudang: Prisma.Decimal | number;
    statusDrop: string;
  }>,
  biayaList: Array<{ nominal: Prisma.Decimal | number }>
): HasilRekonsiliasiTrip {
  const uangJalan = toMoney(uangJalanInput);

  // Uang satpam & gudang yang dibawa dari kantor (seluruh rute awal)
  const komitmenDibawa = toMoney(
    tujuanList.reduce((acc, t) => acc + Number(t.uangSatpam) + Number(t.uangGudang), 0)
  );

  // Uang satpam & gudang yang sah terpakai HANYA untuk tujuan yang TERKIRIM
  const komitmenTerkirim = toMoney(
    tujuanList
      .filter((t) => t.statusDrop === "TERKIRIM")
      .reduce((acc, t) => acc + Number(t.uangSatpam) + Number(t.uangGudang), 0)
  );

  const totalBiayaDriver = toMoney(
    biayaList.reduce((acc, b) => acc + Number(b.nominal), 0)
  );

  const totalTunaiDibawa = toMoney(uangJalan + komitmenDibawa);
  const totalRealisasi = toMoney(totalBiayaDriver + komitmenTerkirim);
  const selisih = toMoney(totalTunaiDibawa - totalRealisasi);

  return {
    uangJalan,
    komitmenDibawa,
    komitmenTerkirim,
    totalBiayaDriver,
    totalTunaiDibawa,
    totalRealisasi,
    selisih,
  };
}

// =====================================================================
//  Queries Verifikasi (Blueprint 5.1 "Halaman Verifikasi" + 4.4 + 4.5)
// =====================================================================

export type AntrianVerifikasiDTO = {
  id: string;
  nomorSj: string;
  cabangId: string | null;
  cabangNama: string;
  driver: string;
  kendaraan: string;
  tanggalBerangkat: string;
  submittedAt: string;
  uangJalan: number;
  totalBiayaDriver: number;
};

export async function getAntrianVerifikasi(
  cabangId?: string | null
): Promise<AntrianVerifikasiDTO[]> {
  const rows = await prisma.perjalanan.findMany({
    where: {
      status: "MENUNGGU_VERIFIKASI",
      ...(cabangId ? { cabangId } : {}),
    },
    include: {
      cabang: { select: { nama: true } },
      driver: { select: { nama: true } },
      kendaraan: { select: { nomorPolisi: true } },
      laporan: { select: { totalBiayaDriver: true, submittedAt: true } },
    },
    orderBy: { updatedAt: "asc" }, // paling lama menunggu = paling atas
  });

  return rows.map((p) => ({
    id: p.id,
    nomorSj: p.nomorSj,
    cabangId: p.cabangId,
    cabangNama: p.cabang?.nama ?? "Bekasi",
    driver: p.driver.nama,
    kendaraan: p.kendaraan.nomorPolisi,
    tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
    submittedAt: p.laporan?.submittedAt
      ? formatWaktuWIB(p.laporan.submittedAt)
      : "—",
    uangJalan: toMoney(p.uangJalan),
    totalBiayaDriver: toMoney(p.laporan?.totalBiayaDriver ?? 0),
  }));
}

export type BiayaRowDTO = {
  id: string;
  kategori: string;
  nominal: number;
  liter: number | null;
  keterangan: string | null;
  fotoBuktiUrl: string | null;
  namaTujuan: string | null; // utk PARKIR
};

export type DetailVerifikasiDTO = {
  id: string;
  nomorSj: string;
  cabangId: string | null;
  cabangNama: string;
  status: string;
  driver: string;
  kendaraan: string;
  standarKmPerLiter: number;
  tanggalBerangkat: string;
  berangkatAktual: string | null;
  catatanTrip: string | null;
  catatanDriver: string | null;
  // KM & BBM (Blueprint 4.4)
  kmAwal: number;
  kmAkhir: number;
  kmTempuh: number;
  totalLiter: number;
  rasioKmPerLiter: number | null;
  anomaliBbm: boolean;
  // Komitmen per drop (sisi kasbon)
  tujuan: Array<{
    id: string;
    urutan: number;
    nama: string;
    uangSatpam: number;
    uangGudang: number;
    statusDrop: string;
  }>;
  totalKomitmen: number;         // Komitmen dibawa dari kantor (semua titik)
  komitmenTerkirim: number;      // Komitmen sah terpakai (hanya titik TERKIRIM)
  // Realisasi driver (sisi laporan)
  biaya: BiayaRowDTO[];
  totalBiayaDriver: number;
  perKategori: Array<{ kategori: string; total: number }>;
  // Rekonsiliasi (Blueprint 4.5)
  uangJalan: number;
  metodeUangJalan: "TUNAI" | "REKENING";
  totalTunai: number;
  totalRealisasi: number;
  selisih: number;
};

export async function getDetailVerifikasi(
  id: string
): Promise<DetailVerifikasiDTO | null> {
  const p = await prisma.perjalanan.findFirst({
    where: { id, status: "MENUNGGU_VERIFIKASI" },
    include: {
      cabang: { select: { nama: true } },
      driver: { select: { nama: true } },
      kendaraan: true,
      tujuan: {
        include: { customer: true, supplier: true },
        orderBy: { urutan: "asc" },
      },
      laporan: { include: { biaya: { orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!p || !p.laporan || p.kmAkhir === null) return null;

  const formatNamaTujuan = (t: {
    customer: { nama: string } | null;
    supplier: { namaPt: string } | null;
  }) =>
    t.customer?.nama ??
    (t.supplier ? `[Supplier] ${t.supplier.namaPt}` : "(Tanpa Tujuan)");

  const tujuanMap = new Map(p.tujuan.map((t) => [t.id, formatNamaTujuan(t)]));
  const biaya: BiayaRowDTO[] = p.laporan.biaya.map((b) => ({
    id: b.id,
    kategori: b.kategori,
    nominal: toMoney(b.nominal),
    liter: b.liter ? Number(b.liter) : null,
    keterangan: b.keterangan,
    fotoBuktiUrl: b.fotoBuktiUrl,
    namaTujuan: b.tujuanPerjalananId
      ? (tujuanMap.get(b.tujuanPerjalananId) ?? null)
      : null,
  }));

  // Gunakan pure helper yang SAMA PERSIS dengan setujuiSettlement
  const rekon = hitungRekonsiliasiTrip(p.uangJalan, p.tujuan, p.laporan.biaya);

  const kmTempuh = p.kmAkhir - p.kmAwal;
  const totalLiter = biaya
    .filter((b) => b.kategori === "BBM")
    .reduce((s, b) => s + (b.liter ?? 0), 0);
  const standar = Number(p.kendaraan.standarKmPerLiter);
  const { rasio, anomali: anomaliBbm } = evaluasiEfisiensiBbm(
    kmTempuh,
    totalLiter,
    standar
  );

  const perKategoriMap = new Map<string, number>();
  for (const b of biaya) {
    perKategoriMap.set(b.kategori, (perKategoriMap.get(b.kategori) ?? 0) + b.nominal);
  }

  return {
    id: p.id,
    nomorSj: p.nomorSj,
    cabangId: p.cabangId,
    cabangNama: p.cabang?.nama ?? "Bekasi",
    status: p.status,
    driver: p.driver.nama,
    kendaraan: `${p.kendaraan.nomorPolisi} · ${p.kendaraan.merk} ${p.kendaraan.tipe}`,
    standarKmPerLiter: standar,
    tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
    berangkatAktual: p.berangkatAktualAt
      ? dayjs(p.berangkatAktualAt).tz(TZ_WIB).format("D MMM YYYY · HH.mm")
      : null,
    catatanTrip: p.catatan,
    catatanDriver: p.laporan.catatanDriver,
    kmAwal: p.kmAwal,
    kmAkhir: p.kmAkhir,
    kmTempuh,
    totalLiter,
    rasioKmPerLiter: rasio,
    anomaliBbm,
    tujuan: p.tujuan.map((t) => ({
      id: t.id,
      urutan: t.urutan,
      nama: formatNamaTujuan(t),
      uangSatpam: toMoney(t.uangSatpam),
      uangGudang: toMoney(t.uangGudang),
      statusDrop: t.statusDrop,
    })),
    totalKomitmen: rekon.komitmenDibawa,
    komitmenTerkirim: rekon.komitmenTerkirim,
    biaya,
    totalBiayaDriver: rekon.totalBiayaDriver,
    perKategori: [...perKategoriMap.entries()].map(([kategori, total]) => ({
      kategori,
      total,
    })),
    uangJalan: rekon.uangJalan,
    metodeUangJalan: p.metodeUangJalan,
    totalTunai: rekon.totalTunaiDibawa,
    totalRealisasi: rekon.totalRealisasi,
    selisih: rekon.selisih,
  };
}
