import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { statusDokumen, type AlertDokumen } from "@/lib/utils/alerts";
import { hitungSisaKmServis } from "@/lib/utils/armada";
import { formatDateInputWIB, umurKendaraan } from "@/lib/utils/date";

export type KendaraanDTO = {
  id: string;
  nomorPolisi: string;
  merk: string;
  tipe: string;
  jenisKendaraan: "MOBIL_TRUK" | "SEPEDA_MOTOR";
  jenisBbm: string;
  tahun: number;
  tanggalPembelian: string;
  odometerSaatIni: number;
  intervalServisKm: number;
  kmServisTerakhir: number;
  standarKmPerLiter: number;
  pajakBerlakuSampai: string;
  kirBerlakuSampai: string | null;
  status: string;
  catatan: string | null;
  // ---- derived (real-time) ----
  umurLabel: string;
  pajakAlert: AlertDokumen;
  kirAlert: AlertDokumen | null; // null = armada tanpa KIR
  sisaKmServis: number;
};

export async function getKendaraanList(
  search?: string
): Promise<KendaraanDTO[]> {
  const q = search?.trim() ?? "";
  const where: Prisma.KendaraanWhereInput | undefined = q
    ? {
        OR: [
          { nomorPolisi: { contains: q, mode: "insensitive" } },
          { merk: { contains: q, mode: "insensitive" } },
          { tipe: { contains: q, mode: "insensitive" } },
        ],
      }
    : undefined;

  const [rows, jenisRows] = await Promise.all([
    prisma.kendaraan.findMany({
      where,
      orderBy: { createdAt: "desc" },
    }),
    prisma.$queryRaw<Array<{ id: string; jenis_kendaraan: string }>>`
      SELECT id, jenis_kendaraan::text AS jenis_kendaraan FROM kendaraan
    `,
  ]);

  const jenisMap = new Map(jenisRows.map((r) => [r.id, r.jenis_kendaraan]));

  return rows.map((k) => ({
    id: k.id,
    nomorPolisi: k.nomorPolisi,
    merk: k.merk,
    tipe: k.tipe,
    jenisKendaraan:
      jenisMap.get(k.id) === "SEPEDA_MOTOR" ? "SEPEDA_MOTOR" : "MOBIL_TRUK",
    jenisBbm: k.jenisBbm,
    tahun: k.tahun,
    tanggalPembelian: formatDateInputWIB(k.tanggalPembelian),
    odometerSaatIni: k.odometerSaatIni,
    intervalServisKm: k.intervalServisKm,
    kmServisTerakhir: k.kmServisTerakhir,
    standarKmPerLiter: Number(k.standarKmPerLiter),
    pajakBerlakuSampai: formatDateInputWIB(k.pajakBerlakuSampai),
    kirBerlakuSampai: k.kirBerlakuSampai ? formatDateInputWIB(k.kirBerlakuSampai) : null,
    status: k.status,
    catatan: k.catatan,
    umurLabel: umurKendaraan(k.tanggalPembelian).label,
    pajakAlert: statusDokumen(k.pajakBerlakuSampai),
    kirAlert: k.kirBerlakuSampai ? statusDokumen(k.kirBerlakuSampai) : null,
    sisaKmServis: hitungSisaKmServis(k),
  }));
}
