import dayjs from "dayjs";
import { prisma } from "@/lib/db";
import {
  TZ_WIB,
  formatWaktuWIB,
  nowWIB,
  parseDateOnlyUTC,
  startOfDayWIB,
} from "@/lib/utils/date";

export type CustomerDTO = {
  id: string;
  kodeCustomer: string;
  nama: string;
  alamat: string;
  wilayah: string;
  sales: string | null;
  pic: string | null;
  telepon: string | null;
  defaultUangSatpam: number;
  defaultUangGudang: number;
  isActive: boolean;
  sjInternalCount: number;
  sjEksternalCount: number;
  totalSjCount: number;
};

export type CustomerRekapBulananDTO = {
  bulanYM: string;     // Contoh: "2026-12"
  bulanLabel: string;  // Contoh: "Desember 2026"
  customers: CustomerDTO[];
};

export function resolvePeriodeBulanWIB(rawBulan?: string | null): {
  bulanYM: string;
  bulanLabel: string;
  dariDateWIB: Date;
  sampaiDateWIB: Date;
  startDateUTC: Date;
  endDateUTC: Date;
} {
  const trimmed = (rawBulan ?? "").trim();
  const isValidYM = /^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed);
  const bulanYM = isValidYM ? trimmed : nowWIB().format("YYYY-MM");

  const awalWIB = dayjs.tz(`${bulanYM}-01`, TZ_WIB).startOf("month");
  const akhirWIB = awalWIB.endOf("month");

  const awalYmd = awalWIB.format("YYYY-MM-DD");
  const akhirYmd = akhirWIB.format("YYYY-MM-DD");

  // Batas waktu WIB untuk kolom @db.Timestamptz (Perjalanan.tanggalBerangkat)
  const dariDateWIB = startOfDayWIB(awalYmd).toDate();
  const sampaiDateWIB = startOfDayWIB(akhirYmd).add(1, "day").toDate();

  // Batas tanggal murni UTC untuk kolom @db.Date (SuratJalanEksternal.tanggal)
  const startDateUTC = parseDateOnlyUTC(awalYmd);
  startDateUTC.setUTCHours(0, 0, 0, 0);
  const endDateUTC = parseDateOnlyUTC(akhirYmd);
  endDateUTC.setUTCHours(23, 59, 59, 999);

  // Format label bahasa Indonesia, huruf awal kapital (mis. "Desember 2026")
  const rawLabel = awalWIB.locale("id").format("MMMM YYYY");
  const bulanLabel = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);

  return {
    bulanYM,
    bulanLabel,
    dariDateWIB,
    sampaiDateWIB,
    startDateUTC,
    endDateUTC,
  };
}

export async function getCustomerRekapBulanan(
  rawBulan?: string | null
): Promise<CustomerRekapBulananDTO> {
  const periode = resolvePeriodeBulanWIB(rawBulan);

  const [rows, internalGroup, eksternalGroup] = await Promise.all([
    prisma.customer.findMany({
      where: { statusVerifikasi: "DISETUJUI" },
    }),
    // 1. SJ Internal: WAJIB perjalanan.status === "SELESAI" (sudah diverifikasi Admin)
    //    DAN statusDrop === "TERKIRIM", patokan tanggal = Perjalanan.tanggalBerangkat
    prisma.tujuanPerjalanan.groupBy({
      by: ["customerId"],
      where: {
        customerId: { not: null },
        statusDrop: "TERKIRIM",
        perjalanan: {
          status: "SELESAI",
          tanggalBerangkat: {
            gte: periode.dariDateWIB,
            lt: periode.sampaiDateWIB,
          },
        },
      },
      _count: { _all: true },
    }),
    // 2. SJ Eksternal: WAJIB status === "DIKEMBALIKAN" (sudah di-ACC kembali),
    //    patokan tanggal = SuratJalanEksternal.tanggal
    prisma.suratJalanEksternal.groupBy({
      by: ["customerId"],
      where: {
        status: "DIKEMBALIKAN",
        tanggal: {
          gte: periode.startDateUTC,
          lte: periode.endDateUTC,
        },
      },
      _count: { _all: true },
    }),
  ]);

  const mapInternal = new Map<string, number>();
  for (const g of internalGroup) {
    if (g.customerId) {
      mapInternal.set(g.customerId, g._count._all);
    }
  }

  const mapEksternal = new Map<string, number>();
  for (const g of eksternalGroup) {
    mapEksternal.set(g.customerId, g._count._all);
  }

  const customers: CustomerDTO[] = rows.map((c) => {
    const sjInternalCount = mapInternal.get(c.id) ?? 0;
    const sjEksternalCount = mapEksternal.get(c.id) ?? 0;
    return {
      id: c.id,
      kodeCustomer: c.kodeCustomer,
      nama: c.nama,
      alamat: c.alamat,
      wilayah: c.wilayah,
      sales: c.sales,
      pic: c.pic,
      telepon: c.telepon,
      defaultUangSatpam: Number(c.defaultUangSatpam),
      defaultUangGudang: Number(c.defaultUangGudang),
      isActive: c.isActive,
      sjInternalCount,
      sjEksternalCount,
      totalSjCount: sjInternalCount + sjEksternalCount,
    };
  });

  // Urutan:
  // 1. Aktif di atas, Nonaktif di bawah
  // 2. Ranking pemakaian SJ tertinggi ke terendah di bulan terpilih
  // 3. Nama customer A-Z bila jumlah pemakaian sama
  customers.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    if (b.totalSjCount !== a.totalSjCount) return b.totalSjCount - a.totalSjCount;
    return a.nama.localeCompare(b.nama, "id-ID");
  });

  return {
    bulanYM: periode.bulanYM,
    bulanLabel: periode.bulanLabel,
    customers,
  };
}

export async function getCustomerList(
  rawBulan?: string | null
): Promise<CustomerDTO[]> {
  const rekap = await getCustomerRekapBulanan(rawBulan);
  return rekap.customers;
}

export type PendingCustomerDTO = {
  id: string;
  kodeCustomer: string;
  nama: string;
  wilayah: string;
  alamat: string;
  pic: string;
  telepon: string;
  sales: string;
  defaultUangSatpam: number;
  defaultUangGudang: number;
  pengajuNama: string;
  createdAtLabel: string;
  kunjunganNomor: string | null;
  kunjunganCatatan: string | null;
  duplikatMirip: string[];
};

export async function getPendingCustomersList(): Promise<PendingCustomerDTO[]> {
  const [pendingRows, existingNames] = await Promise.all([
    prisma.customer.findMany({
      where: { statusVerifikasi: "MENUNGGU_VERIFIKASI" },
      include: {
        pengaju: { select: { nama: true } },
        kunjunganSales: {
          where: { status: "MENUNGGU_VERIFIKASI_CUSTOMER" },
          select: { nomorKunjungan: true, catatanJadwal: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.customer.findMany({
      where: { statusVerifikasi: "DISETUJUI" },
      select: { nama: true, kodeCustomer: true },
    }),
  ]);

  return pendingRows.map((c) => {
    const key = c.nama.trim().toLowerCase();
    const tokens = key.split(/\s+/).filter((t) => t.length >= 3);
    const duplikatMirip = existingNames
      .filter((ex) => {
        const exKey = ex.nama.trim().toLowerCase();
        if (exKey === key || exKey.includes(key) || key.includes(exKey)) return true;
        if (tokens.length >= 2) {
          const hit = tokens.filter((t) => exKey.includes(t)).length;
          return hit >= 2;
        }
        return false;
      })
      .slice(0, 3)
      .map((ex) => `${ex.nama} (${ex.kodeCustomer})`);

    return {
      id: c.id,
      kodeCustomer: c.kodeCustomer,
      nama: c.nama,
      wilayah: c.wilayah,
      alamat: c.alamat,
      pic: c.pic ?? "",
      telepon: c.telepon ?? "",
      sales: c.sales ?? c.pengaju?.nama ?? "",
      defaultUangSatpam: Number(c.defaultUangSatpam),
      defaultUangGudang: Number(c.defaultUangGudang),
      pengajuNama: c.pengaju?.nama ?? c.sales ?? "Sales",
      createdAtLabel: formatWaktuWIB(c.createdAt),
      kunjunganNomor: c.kunjunganSales[0]?.nomorKunjungan ?? null,
      kunjunganCatatan: c.kunjunganSales[0]?.catatanJadwal ?? null,
      duplikatMirip,
    };
  });
}

export async function getPendingCustomerById(
  customerId: string
): Promise<PendingCustomerDTO | null> {
  const list = await getPendingCustomersList();
  return list.find((c) => c.id === customerId) ?? null;
}
