import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { hitungSisaKmServis } from "@/lib/utils/armada";
import {
  formatDateInputWIB,
  formatTanggalID,
  startOfDayWIB,
} from "@/lib/utils/date";
import { parseDateRangeYMD } from "@/lib/utils/search";
import { urlBukti } from "@/lib/url-bukti";
import { KATEGORI_LABEL } from "@/modules/sj-eksternal/schema";

// =====================================================================
//  Query modul Perjalanan — semua DTO plain-serializable
//  (Decimal→number, Date→string) agar aman dilempar ke client component.
// =====================================================================

// Status trip yang menyandera kasbon → basis "Dana Pending" (Blueprint 4.5 Step 1)
export const STATUS_TRIP_AKTIF = [
  "DITUGASKAN",
  "BERJALAN",
  "MENUNGGU_VERIFIKASI",
] as const;

// ---------------------------------------------------------------------
//  HELPER PARSER RENTANG TANGGAL DARI SEARCH BAR PINTAR
//  Mendukung format:
//   - "2026-10-01 - 2026-10-31" / "2026-10-01 s/d 2026-10-31"
//   - "01/10/2026 - 31/10/2026" / "01-10-2026 s/d 31-10-2026"
//   - Tanggal tunggal "2026-10-30" atau "30/10/2026"
// ---------------------------------------------------------------------
export function parseSearchDateRange(
  rawSearch: string
): { startDate: Date; endDate: Date; startYmd: string; endYmd: string } | null {
  const parsed = parseDateRangeYMD(rawSearch);
  if (!parsed) return null;
  const startDate = startOfDayWIB(parsed.startYmd).toDate();
  const endDate = startOfDayWIB(parsed.endYmd)
    .add(1, "day")
    .subtract(1, "millisecond")
    .toDate();
  return { startDate, endDate, startYmd: parsed.startYmd, endYmd: parsed.endYmd };
}

// ---------------------------------------------------------------------
//  LIST
// ---------------------------------------------------------------------

export type PerjalananListDTO = {
  id: string;
  nomorSj: string;
  cabangId: string | null;
  cabangNama: string;
  tanggalBerangkat: string;
  tanggalBerangkatISO: string;
  kendaraan: string;
  kendaraanId: string;
  driver: string;
  driverId: string;
  jumlahTujuan: number;
  daftarNamaTujuan: string[];
  labelDrop: string; // Format: "2 titik: PT Bengkel Maju, PT Sawit"
  uangJalan: number;
  metodeUangJalan: "TUNAI" | "REKENING";
  status: string;
};

export async function getPerjalananList(
  search?: string,
  cabangId?: string | null
): Promise<PerjalananListDTO[]> {
  const q = search?.trim() ?? "";
  const dateRange = q ? parseSearchDateRange(q) : null;

  const searchWhere: Prisma.PerjalananWhereInput | undefined = q
    ? {
        OR: [
          { nomorSj: { contains: q, mode: "insensitive" } },
          {
            tujuan: {
              some: {
                OR: [
                  {
                    customer: {
                      nama: { contains: q, mode: "insensitive" },
                    },
                  },
                  {
                    supplier: {
                      namaPt: { contains: q, mode: "insensitive" },
                    },
                  },
                ],
              },
            },
          },
          {
            kendaraan: {
              nomorPolisi: { contains: q, mode: "insensitive" },
            },
          },
          {
            driver: {
              nama: { contains: q, mode: "insensitive" },
            },
          },
          ...(dateRange
            ? [
                {
                  tanggalBerangkat: {
                    gte: dateRange.startDate,
                    lte: dateRange.endDate,
                  },
                },
              ]
            : []),
        ],
      }
    : undefined;

  const where: Prisma.PerjalananWhereInput | undefined =
    searchWhere || cabangId
      ? {
          ...(searchWhere ?? {}),
          ...(cabangId ? { cabangId } : {}),
        }
      : undefined;

  const rows = await prisma.perjalanan.findMany({
    where,
    include: {
      cabang: { select: { nama: true } },
      kendaraan: { select: { nomorPolisi: true } },
      driver: { select: { nama: true } },
      tujuan: {
        include: {
          customer: { select: { nama: true } },
          supplier: { select: { namaPt: true } },
        },
        orderBy: { urutan: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return rows.map((p) => {
    const daftarNamaTujuan = p.tujuan.map(
      (t) =>
        t.customer?.nama ??
        (t.supplier ? `[Supplier] ${t.supplier.namaPt}` : "(Tanpa Nama)")
    );
    const jumlahTujuan = p.tujuan.length;
    const labelDrop =
      jumlahTujuan > 0
        ? `${jumlahTujuan} titik: ${daftarNamaTujuan.join(", ")}`
        : "0 titik";

    return {
      id: p.id,
      nomorSj: p.nomorSj,
      cabangId: p.cabangId,
      cabangNama: p.cabang?.nama ?? "Bekasi",
      tanggalBerangkat: formatTanggalID(p.tanggalBerangkat),
      tanggalBerangkatISO: formatDateInputWIB(p.tanggalBerangkat),
      kendaraan: p.kendaraan.nomorPolisi,
      kendaraanId: p.kendaraanId,
      driver: p.driver.nama,
      driverId: p.driverId,
      jumlahTujuan,
      daftarNamaTujuan,
      labelDrop,
      uangJalan: Number(p.uangJalan),
      metodeUangJalan: p.metodeUangJalan,
      status: p.status,
    };
  });
}

// ---------------------------------------------------------------------
//  DETAIL
// ---------------------------------------------------------------------

export type TujuanDetailDTO = {
  id: string;
  urutan: number;
  tipeTujuan: "CUSTOMER" | "SUPPLIER";
  customerId: string;
  supplierId: string;
  kodeCustomer: string;
  namaCustomer: string;
  alamat: string;
  wilayah: string;
  uangSatpam: number;
  uangGudang: number;
  statusDrop: string;
};

export type PerjalananDetailDTO = {
  id: string;
  nomorSj: string;
  cabangId: string | null;
  cabangNama: string;
  status: string;
  kendaraanId: string;
  kendaraanLabel: string;
  kendaraanStatus: string;
  driverId: string;
  driverNama: string;
  dibuatOlehNama: string;
  tanggalBerangkatInput: string; // YYYY-MM-DD utk form edit
  tanggalBerangkatLabel: string; // utk tampilan
  kmAwal: number;
  kmAkhir: number | null;
  uangJalan: number;
  metodeUangJalan: "TUNAI" | "REKENING";
  totalKomitmen: number; // Σ(satpam+gudang) — estimasi biaya tetap per drop
  catatan: string | null;
  tujuan: TujuanDetailDTO[];
  bukti: {
    id: string;
    kategori: string;
    nominal: number;
    keterangan: string | null;
    url: string;
  }[];
};

export async function getPerjalananDetail(
  id: string
): Promise<PerjalananDetailDTO | null> {
  const p = await prisma.perjalanan.findUnique({
    where: { id },
    include: {
      cabang: { select: { nama: true } },
      kendaraan: true,
      driver: { select: { nama: true } },
      pembuat: { select: { nama: true } },
      tujuan: {
        include: { customer: true, supplier: true },
        orderBy: { urutan: "asc" },
      },
      // Tarik juga laporan biayanya buat arsip foto bukti
      laporan: { include: { biaya: { orderBy: { createdAt: "asc" } } } },
    },
  });
  if (!p) return null;

  const tujuan: TujuanDetailDTO[] = p.tujuan.map((t) => {
    if (t.supplier) {
      return {
        id: t.id,
        urutan: t.urutan,
        tipeTujuan: "SUPPLIER",
        customerId: "",
        supplierId: t.supplierId ?? t.supplier.id,
        kodeCustomer: "SUPPLIER",
        namaCustomer: t.supplier.namaPt,
        alamat: t.supplier.alamat?.trim() || "-",
        wilayah: t.supplier.pic
          ? `PIC: ${t.supplier.pic}`
          : "Master Supplier",
        uangSatpam: Number(t.uangSatpam),
        uangGudang: Number(t.uangGudang),
        statusDrop: t.statusDrop,
      };
    }

    return {
      id: t.id,
      urutan: t.urutan,
      tipeTujuan: "CUSTOMER",
      customerId: t.customerId ?? "",
      supplierId: "",
      kodeCustomer: t.customer?.kodeCustomer ?? "-",
      namaCustomer: t.customer?.nama ?? "(Tanpa Nama)",
      alamat: t.customer?.alamat ?? "-",
      wilayah: t.customer?.wilayah ?? "-",
      uangSatpam: Number(t.uangSatpam),
      uangGudang: Number(t.uangGudang),
      statusDrop: t.statusDrop,
    };
  });

  const bukti = (p.laporan?.biaya ?? [])
    .filter((b) => b.fotoBuktiUrl)
    .map((b) => ({
      id: b.id,
      kategori: b.kategori,
      nominal: Number(b.nominal),
      keterangan: b.keterangan,
      url: urlBukti(b.fotoBuktiUrl)!,
    }));

  return {
    id: p.id,
    nomorSj: p.nomorSj,
    cabangId: p.cabangId,
    cabangNama: p.cabang?.nama ?? "Bekasi",
    status: p.status,
    kendaraanId: p.kendaraanId,
    kendaraanLabel: `${p.kendaraan.nomorPolisi} — ${p.kendaraan.merk} ${p.kendaraan.tipe}`,
    kendaraanStatus: p.kendaraan.status,
    driverId: p.driverId,
    driverNama: p.driver.nama,
    dibuatOlehNama: p.pembuat.nama,
    tanggalBerangkatInput: formatDateInputWIB(p.tanggalBerangkat),
    tanggalBerangkatLabel: formatTanggalID(p.tanggalBerangkat),
    kmAwal: p.kmAwal,
    kmAkhir: p.kmAkhir,
    uangJalan: Number(p.uangJalan),
    metodeUangJalan: p.metodeUangJalan,
    totalKomitmen: tujuan.reduce((s, t) => s + t.uangSatpam + t.uangGudang, 0),
    catatan: p.catatan,
    tujuan,
    bukti,
  };
}

// ---------------------------------------------------------------------
//  OPSI FORM (armada layak tugas, driver bebas, customer + tarif default)
// ---------------------------------------------------------------------

export type KendaraanOption = {
  id: string;
  nomorPolisi: string;
  jenisKendaraan: "MOBIL_TRUK" | "SEPEDA_MOTOR";
  label: string;
  status: string;
  odometerSaatIni: number;
  sisaKmServis: number;
};

export type DriverOption = { id: string; nama: string; username: string };

export type CustomerOption = {
  id: string;
  kodeCustomer: string;
  nama: string;
  wilayah: string;
  alamat: string;
  defaultUangSatpam: number;
  defaultUangGudang: number;
};

export type SupplierOption = {
  id: string;
  namaPt: string;
  pic: string | null;
  kontak: string | null;
  alamat: string | null;
};

export type FormOptions = {
  kendaraan: KendaraanOption[];
  drivers: DriverOption[];
  customers: CustomerOption[];
  suppliers: SupplierOption[];
};

export async function getFormOptions(include?: {
  kendaraanId?: string;
  driverId?: string;
}): Promise<FormOptions> {
  const [kendaraanRows, jenisRows, driverRows, tripAktif, customerRows, supplierRows] =
    await Promise.all([
      prisma.kendaraan.findMany({
        where: {
          OR: [
            { status: { in: ["TERSEDIA", "PERLU_SERVIS"] } },
            ...(include?.kendaraanId ? [{ id: include.kendaraanId }] : []),
          ],
        },
        orderBy: { nomorPolisi: "asc" },
      }),
      prisma.$queryRaw<Array<{ id: string; jenis_kendaraan: string }>>`
        SELECT id, jenis_kendaraan::text AS jenis_kendaraan FROM kendaraan
      `,
      prisma.user.findMany({
        where: { role: "DRIVER", isActive: true },
        orderBy: { nama: "asc" },
      }),
      prisma.perjalanan.findMany({
        where: { status: { in: ["DITUGASKAN", "BERJALAN"] } },
        select: { driverId: true },
      }),
      prisma.customer.findMany({
        where: { isActive: true },
        orderBy: [{ wilayah: "asc" }, { nama: "asc" }],
      }),
      prisma.supplier.findMany({
        orderBy: { namaPt: "asc" },
      }),
    ]);

  const jenisMap = new Map(jenisRows.map((r) => [r.id, r.jenis_kendaraan]));
  const busy = new Set(tripAktif.map((t) => t.driverId));
  if (include?.driverId) busy.delete(include.driverId);

  return {
    kendaraan: kendaraanRows.map((k) => {
      const jenisKendaraan =
        jenisMap.get(k.id) === "SEPEDA_MOTOR" ? "SEPEDA_MOTOR" : "MOBIL_TRUK";
      return {
        id: k.id,
        nomorPolisi: k.nomorPolisi,
        jenisKendaraan,
        label:
          jenisKendaraan === "SEPEDA_MOTOR"
            ? `${k.nomorPolisi} — ${k.merk} ${k.tipe} (Sepeda Motor)`
            : `${k.nomorPolisi} — ${k.merk} ${k.tipe}`,
        status: k.status,
        odometerSaatIni: k.odometerSaatIni,
        sisaKmServis: hitungSisaKmServis(k),
      };
    }),
    drivers: driverRows
      .filter((d) => !busy.has(d.id))
      .map((d) => ({ id: d.id, nama: d.nama, username: d.username })),
    customers: customerRows.map((c) => ({
      id: c.id,
      kodeCustomer: c.kodeCustomer,
      nama: c.nama,
      wilayah: c.wilayah,
      alamat: c.alamat,
      defaultUangSatpam: Number(c.defaultUangSatpam),
      defaultUangGudang: Number(c.defaultUangGudang),
    })),
    suppliers: supplierRows.map((s) => ({
      id: s.id,
      namaPt: s.namaPt,
      pic: s.pic,
      kontak: s.kontak,
      alamat: s.alamat,
    })),
  };
}

// ---------------------------------------------------------------------
//  DANA PENDING (Blueprint 4.5 Step 1) — kasbon di jalan, BELUM potong kas
// ---------------------------------------------------------------------

export type DanaPendingDetailDTO = {
  tunai: number;
  rekening: number;
  total: number;
};

export async function getDanaPendingDetail(
  cabangId?: string | null
): Promise<DanaPendingDetailDTO> {
  const trips = await prisma.perjalanan.findMany({
    where: {
      status: { in: [...STATUS_TRIP_AKTIF] },
      ...(cabangId ? { cabangId } : {}),
    },
    select: {
      uangJalan: true,
      metodeUangJalan: true,
      tujuan: { select: { uangSatpam: true, uangGudang: true } },
    },
  });
  let tunai = 0;
  let rekening = 0;
  for (const t of trips) {
    const nominal =
      Number(t.uangJalan) +
      t.tujuan.reduce((k, d) => k + Number(d.uangSatpam) + Number(d.uangGudang), 0);
    if (t.metodeUangJalan === "REKENING") rekening += nominal;
    else tunai += nominal;
  }
  return { tunai, rekening, total: tunai + rekening };
}

export async function getDanaPending(cabangId?: string | null): Promise<number> {
  const d = await getDanaPendingDetail(cabangId);
  return d.total;
}

export async function getTripAktifCount(cabangId?: string | null): Promise<number> {
  return prisma.perjalanan.count({
    where: {
      status: { in: [...STATUS_TRIP_AKTIF] },
      ...(cabangId ? { cabangId } : {}),
    },
  });
}

// 👇👇 INI BAGIAN YANG UDAH DIPISAH SATPAM DAN GUDANGNYA 👇👇

export type ManifestRowDTO = {
  nomorSj: string;
  driver: string;
  kendaraan: string;
  tujuan: string;
  uangJalan: number;
  uangSatpam: number; // 👈 Dipisah
  uangGudang: number; // 👈 Dipisah
  totalUang: number;
};

export async function getManifestDiterbitkan(
  cabangId?: string | null
): Promise<ManifestRowDTO[]> {
  const trips = await prisma.perjalanan.findMany({
    where: {
      status: { in: ["DITUGASKAN", "BERJALAN"] },
      ...(cabangId ? { cabangId } : {}),
    },
    include: {
      driver: { select: { nama: true } },
      kendaraan: { select: { nomorPolisi: true } },
      tujuan: {
        include: {
          customer: { select: { nama: true } },
          supplier: { select: { namaPt: true } },
        },
        orderBy: { urutan: "asc" },
      }
    },
    orderBy: { driver: { nama: "asc" } }
  });

  return trips.map(t => {
    const uangJalan = Number(t.uangJalan);
    
    // 👇 Hitung terpisah
    const uangSatpam = t.tujuan.reduce((s, d) => s + Number(d.uangSatpam), 0);
    const uangGudang = t.tujuan.reduce((s, d) => s + Number(d.uangGudang), 0);
    
    const namaCustomers = t.tujuan
      .map(
        (d) =>
          d.customer?.nama ??
          (d.supplier ? `[Supplier] ${d.supplier.namaPt}` : "(Tanpa Nama)")
      )
      .join(" ; ");

    return {
      nomorSj: t.nomorSj,
      driver: t.driver.nama,
      kendaraan: t.kendaraan.nomorPolisi,
      tujuan: namaCustomers,
      uangJalan,
      uangSatpam, // 👈 Dimasukin ke objek
      uangGudang, // 👈 Dimasukin ke objek
      totalUang: uangJalan + uangSatpam + uangGudang
    };
  });
}

export type ManifestSjEksternalDTO = {
  nomorSj: string;
  tanggal: string;
  namaPengirim: string;
  kategoriLabel: string;
  tujuan: string;
};

export async function getManifestSjEksternalDibawa(
  cabangId?: string | null
): Promise<ManifestSjEksternalDTO[]> {
  const rows = await prisma.suratJalanEksternal.findMany({
    where: {
      status: "DIBAWA",
      ...(cabangId ? { cabangId } : {}),
    },
    include: {
      customer: { select: { nama: true, wilayah: true } },
    },
    orderBy: [{ tanggal: "asc" }, { createdAt: "asc" }],
  });

  return rows.map((r) => ({
    nomorSj: r.nomorSj,
    tanggal: formatTanggalID(r.tanggal),
    namaPengirim: r.namaPengirim,
    kategoriLabel: KATEGORI_LABEL[r.kategoriPengirim] ?? r.kategoriPengirim,
    tujuan:
      r.customer.wilayah && r.customer.wilayah !== "-"
        ? `${r.customer.nama} (${r.customer.wilayah})`
        : r.customer.nama,
  }));
}