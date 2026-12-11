import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireDriver } from "@/lib/auth-guard";
import { urlBukti } from "@/lib/url-bukti";
import { formatTanggalID, formatWaktuWIB, toMoney } from "@/lib/utils/date";
import { hitungRekonsiliasiTrip } from "@/modules/verifikasi/queries";

// =====================================================================
//  KEAMANAN MUTLAK (spec Sprint 3 #2):
//  Setiap fungsi di file ini MEMANGGIL requireDriver() sendiri dan
//  MENYUNTIKKAN driverId = session.user.id ke dalam WHERE.
//  Scoping tidak bisa terlupa oleh pemanggil — driver mustahil membaca
//  tugas/riwayat driver lain, bahkan lewat manipulasi URL.
// =====================================================================

export type DropDTO = {
  id: string;
  urutan: number;
  namaCustomer: string;
  alamat: string;
  wilayah: string;
  statusDrop: string;
  uangSatpam: number;
  uangGudang: number;
};

export type TugasAktifDTO = {
  id: string;
  nomorSj: string;
  status: "DITUGASKAN" | "BERJALAN";
  kendaraan: string;
  tanggalBerangkat: string;
  berangkatAktual: string | null;
  kmAwal: number;
  uangJalan: number;
  catatan: string | null;
  tujuan: DropDTO[];
  laporanPerluRevisi: boolean;
  catatanAdmin: string | null;
};

const INCLUDE_TUGAS_AKTIF = {
  kendaraan: { select: { nomorPolisi: true, merk: true, tipe: true } },
  tujuan: {
    include: { customer: true, supplier: true },
    orderBy: { urutan: "asc" as const },
  },
  laporan: { select: { status: true, catatanAdmin: true } },
} satisfies Prisma.PerjalananInclude;

type PerjalananTugasPayload = Prisma.PerjalananGetPayload<{
  include: typeof INCLUDE_TUGAS_AKTIF;
}>;

function mapTugasAktifDTO(p: PerjalananTugasPayload): TugasAktifDTO {
  return {
    id: p.id,
    nomorSj: p.nomorSj,
    status: p.status as "DITUGASKAN" | "BERJALAN",
    kendaraan: p.kendaraan
      ? `${p.kendaraan.nomorPolisi} · ${p.kendaraan.merk} ${p.kendaraan.tipe}`
      : "Armada Belum Ditentukan",
    tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
    berangkatAktual: p.berangkatAktualAt ? formatWaktuWIB(p.berangkatAktualAt) : null,
    kmAwal: Number(p.kmAwal || 0),
    uangJalan: Number(p.uangJalan || 0),
    catatan: p.catatan,
    tujuan: p.tujuan.map((t) => ({
      id: t.id,
      urutan: t.urutan,
      namaCustomer:
        t.customer?.nama ??
        (t.supplier ? `[Supplier] ${t.supplier.namaPt}` : "(Tanpa Tujuan)"),
      alamat: t.customer?.alamat ?? t.supplier?.alamat?.trim() ?? "-",
      wilayah:
        t.customer?.wilayah ??
        (t.supplier?.pic ? `PIC: ${t.supplier.pic}` : "Master Supplier"),
      statusDrop: t.statusDrop,
      uangSatpam: Number(t.uangSatpam || 0),
      uangGudang: Number(t.uangGudang || 0),
    })),
    laporanPerluRevisi: p.laporan?.status === "PERLU_REVISI",
    catatanAdmin:
      p.laporan?.status === "PERLU_REVISI" ? (p.laporan.catatanAdmin ?? null) : null,
  };
}

// Tugas aktif milik driver yang login — hanya DITUGASKAN / BERJALAN.
export async function getTugasAktif(): Promise<TugasAktifDTO | null> {
  const session = await requireDriver();

  const p = await prisma.perjalanan.findFirst({
    where: {
      driverId: session.user.id,
      status: { in: ["DITUGASKAN", "BERJALAN"] },
    },
    include: INCLUDE_TUGAS_AKTIF,
    orderBy: [{ tanggalBerangkat: "asc" }, { createdAt: "asc" }],
  });

  return p ? mapTugasAktifDTO(p) : null;
}

// Data trip untuk wizard laporan — hanya trip MILIK driver ini & BERJALAN.
export async function getTugasUntukLapor(
  tripId: string
): Promise<TugasAktifDTO | null> {
  const session = await requireDriver();

  const p = await prisma.perjalanan.findFirst({
    where: {
      id: tripId,
      driverId: session.user.id,
      status: "BERJALAN",
    },
    include: INCLUDE_TUGAS_AKTIF,
  });

  return p ? mapTugasAktifDTO(p) : null;
}

export type RiwayatDTO = {
  id: string;
  nomorSj: string;
  tanggalBerangkat: string;
  kendaraan: string;
  jumlahDrop: number;
  status: string;
  uangJalan: number;
  metodeUangJalan: "TUNAI" | "REKENING";
  totalBiaya: number | null;
  jumlahFoto: number;
};

// Riwayat MILIK driver sendiri — dibatasi 20 terbaru (hemat memori HP).
export async function getRiwayatTugas(): Promise<RiwayatDTO[]> {
  const session = await requireDriver();

  const rows = await prisma.perjalanan.findMany({
    where: {
      driverId: session.user.id,
      status: { in: ["MENUNGGU_VERIFIKASI", "SELESAI", "DIBATALKAN"] },
    },
    include: {
      kendaraan: { select: { nomorPolisi: true } },
      laporan: {
        select: {
          totalBiayaDriver: true,
          biaya: { select: { fotoBuktiUrl: true } },
        },
      },
      _count: { select: { tujuan: true } },
    },
    orderBy: { tanggalBerangkat: "desc" },
    take: 20,
  });

  return rows.map((p) => ({
    id: p.id,
    nomorSj: p.nomorSj,
    tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
    kendaraan: p.kendaraan?.nomorPolisi || "-",
    jumlahDrop: p._count.tujuan,
    status: p.status,
    uangJalan: Number(p.uangJalan || 0),
    metodeUangJalan: p.metodeUangJalan,
    totalBiaya: p.laporan ? Number(p.laporan.totalBiayaDriver) : null,
    jumlahFoto: (p.laporan?.biaya ?? []).filter((b) => Boolean(b.fotoBuktiUrl))
      .length,
  }));
}

export type RiwayatBiayaDriverDTO = {
  id: string;
  kategori: string;
  nominal: number;
  liter: number | null;
  keterangan: string | null;
  namaTujuan: string | null;
  fotoBuktiUrl: string | null;
};

export type RiwayatDetailDriverDTO = {
  id: string;
  nomorSj: string;
  status: string;
  cabangNama: string;
  kendaraan: string;
  tanggalBerangkat: string;
  berangkatAktual: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  verifikatorNama: string | null;
  kmAwal: number;
  kmAkhir: number | null;
  kmTempuh: number | null;
  uangJalan: number;
  metodeUangJalan: "TUNAI" | "REKENING";
  komitmenDibawa: number;
  komitmenTerkirim: number;
  totalDanaDibawa: number;
  totalBiayaDriver: number;
  totalRealisasi: number;
  selisih: number;
  catatanTrip: string | null;
  catatanDriver: string | null;
  catatanAdmin: string | null;
  tujuan: DropDTO[];
  biaya: RiwayatBiayaDriverDTO[];
};

// Detail riwayat MILIK driver sendiri (Anti-IDOR: wajib driverId === session.user.id).
export async function getRiwayatDetailDriver(
  tripId: string
): Promise<RiwayatDetailDriverDTO | null> {
  const session = await requireDriver();

  const p = await prisma.perjalanan.findFirst({
    where: {
      id: tripId,
      driverId: session.user.id,
      status: { in: ["MENUNGGU_VERIFIKASI", "SELESAI", "DIBATALKAN"] },
    },
    include: {
      cabang: { select: { nama: true } },
      kendaraan: { select: { nomorPolisi: true, merk: true, tipe: true } },
      verifikator: { select: { nama: true } },
      tujuan: {
        include: { customer: true, supplier: true },
        orderBy: { urutan: "asc" },
      },
      laporan: {
        include: {
          biaya: { orderBy: { createdAt: "asc" } },
        },
      },
    },
  });

  if (!p) return null;

  const tujuan: DropDTO[] = p.tujuan.map((t) => ({
    id: t.id,
    urutan: t.urutan,
    namaCustomer:
      t.customer?.nama ??
      (t.supplier ? `[Supplier] ${t.supplier.namaPt}` : "(Tanpa Tujuan)"),
    alamat: t.customer?.alamat ?? t.supplier?.alamat?.trim() ?? "-",
    wilayah:
      t.customer?.wilayah ??
      (t.supplier?.pic ? `PIC: ${t.supplier.pic}` : "Master Supplier"),
    statusDrop: t.statusDrop,
    uangSatpam: Number(t.uangSatpam || 0),
    uangGudang: Number(t.uangGudang || 0),
  }));

  const tujuanMap = new Map(tujuan.map((t) => [t.id, t.namaCustomer]));

  const biayaRaw = p.laporan?.biaya ?? [];
  const biaya: RiwayatBiayaDriverDTO[] = biayaRaw.map((b) => ({
    id: b.id,
    kategori: b.kategori,
    nominal: toMoney(b.nominal),
    liter: b.liter !== null ? Number(b.liter) : null,
    keterangan: b.keterangan,
    namaTujuan: b.tujuanPerjalananId
      ? (tujuanMap.get(b.tujuanPerjalananId) ?? null)
      : null,
    fotoBuktiUrl: urlBukti(b.fotoBuktiUrl),
  }));

  const rekon = hitungRekonsiliasiTrip(p.uangJalan, p.tujuan, biayaRaw);
  const kmAwal = Number(p.kmAwal || 0);
  const kmAkhir = p.kmAkhir !== null ? Number(p.kmAkhir) : null;
  const kmTempuh = kmAkhir !== null ? Math.max(0, kmAkhir - kmAwal) : null;

  return {
    id: p.id,
    nomorSj: p.nomorSj,
    status: p.status,
    cabangNama: p.cabang?.nama ?? "Bekasi",
    kendaraan: p.kendaraan
      ? `${p.kendaraan.nomorPolisi} · ${p.kendaraan.merk} ${p.kendaraan.tipe}`
      : "Armada",
    tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
    berangkatAktual: p.berangkatAktualAt
      ? formatWaktuWIB(p.berangkatAktualAt)
      : null,
    submittedAt: p.laporan?.submittedAt
      ? formatWaktuWIB(p.laporan.submittedAt)
      : null,
    verifiedAt: p.verifiedAt ? formatWaktuWIB(p.verifiedAt) : null,
    verifikatorNama: p.verifikator?.nama ?? null,
    kmAwal,
    kmAkhir,
    kmTempuh,
    uangJalan: rekon.uangJalan,
    metodeUangJalan: p.metodeUangJalan,
    komitmenDibawa: rekon.komitmenDibawa,
    komitmenTerkirim: rekon.komitmenTerkirim,
    totalDanaDibawa: rekon.totalTunaiDibawa,
    totalBiayaDriver: rekon.totalBiayaDriver,
    totalRealisasi:
      p.totalRealisasi !== null
        ? toMoney(p.totalRealisasi)
        : rekon.totalRealisasi,
    selisih: p.selisih !== null ? toMoney(p.selisih) : rekon.selisih,
    catatanTrip: p.catatan,
    catatanDriver: p.laporan?.catatanDriver ?? null,
    catatanAdmin: p.laporan?.catatanAdmin ?? null,
    tujuan,
    biaya,
  };
}
