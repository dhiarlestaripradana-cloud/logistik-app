import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireDriver } from "@/lib/auth-guard";
import { formatTanggalID, formatWaktuWIB } from "@/lib/utils/date";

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
  totalBiaya: number | null;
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
      laporan: { select: { totalBiayaDriver: true } },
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
    totalBiaya: p.laporan ? Number(p.laporan.totalBiayaDriver) : null,
  }));
}
