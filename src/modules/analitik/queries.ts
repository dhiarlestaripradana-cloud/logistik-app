import { prisma } from "@/lib/db";
import { evaluasiEfisiensiBbm } from "@/lib/utils/armada";
import {
  formatTanggalID,
  parseDateOnlyUTC,
  startOfDayWIB,
} from "@/lib/utils/date";

// =====================================================================
//  Analitik & Laporan Eksekutif (Blueprint 4.4 + 5.3.3)
//  Rekap trip SELESAI + KPI pengeluaran + efisiensi BBM per armada.
// =====================================================================

export type FilterAnalitik = {
  dari?: string;    // YYYY-MM-DD
  sampai?: string;  // YYYY-MM-DD
  kendaraanId?: string;
  driverId?: string;
  cabangId?: string | null;
};

export type RekapTripRow = {
  id: string;
  nomorSj: string;
  cabangNama: string;
  tanggal: string;
  kendaraan: string;
  driver: string;
  kmTempuh: number;
  liter: number;
  rasio: number | null;       // km/L aktual
  standar: number;            // km/L standar armada
  anomali: boolean;           // rasio < 80% standar (Blueprint 4.4)
  biayaBbm: number;
  biayaNonBbm: number;        // realisasi − BBM (termasuk satpam/gudang)
  totalRealisasi: number;
  selisih: number;
};

export type AnalitikDTO = {
  periodeLabel: string;
  rows: RekapTripRow[];
  kpi: {
    totalRealisasi: number;
    totalBbm: number;
    totalNonBbm: number;
    totalKm: number;
    totalLiter: number;
    rasioAktual: number | null;   // Σkm / Σliter
    rasioStandar: number | null;  // rata-rata standar armada terlibat
    jumlahTrip: number;
    jumlahAnomali: number;
  };
};

// Default periode: tanggal 1 bulan berjalan s/d hari ini (WIB).
export function periodeDefault(): { dari: string; sampai: string } {
  const kini = startOfDayWIB();
  return {
    dari: kini.startOf("month").format("YYYY-MM-DD"),
    sampai: kini.format("YYYY-MM-DD"),
  };
}

/**
 * Helper terpusat untuk mengurai rentang filter tanggal (WIB untuk Timestamptz & UTC Date untuk @db.Date).
 * Menghilangkan pengulangan kode parsing tanggal di 4 fungsi laporan berbeda.
 */
function resolveRentangPeriode(f: { dari?: string; sampai?: string }) {
  const def = periodeDefault();
  const dari = (f.dari || def.dari).trim();
  const sampai = (f.sampai || def.sampai).trim();
  const dariDate = startOfDayWIB(dari).toDate();
  const sampaiDate = startOfDayWIB(sampai).add(1, "day").toDate();

  // Variabel startDate (00:00:00.000) & endDate (23:59:59.999) eksplisit
  // untuk mencegah kebocoran zona waktu pada filter tanggal (khususnya SJ Eksternal).
  const startDate = parseDateOnlyUTC(dari);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDate = parseDateOnlyUTC(sampai);
  endDate.setUTCHours(23, 59, 59, 999);

  const periodeLabel = `${formatTanggalID(dariDate)} — ${formatTanggalID(startOfDayWIB(sampai).toDate())}`;

  return {
    dari,
    sampai,
    dariDate,
    sampaiDate,
    startDate,
    endDate,
    periodeLabel,
  };
}

async function resolveCabangSuffix(cabangId?: string | null): Promise<string> {
  if (!cabangId) return "Semua Cabang";
  const c = await prisma.cabang.findUnique({
    where: { id: cabangId },
    select: { nama: true },
  });
  return c ? `Cabang ${c.nama}` : "Cabang";
}

export async function resolveLaporanFilterParts(f: {
  dari?: string;
  sampai?: string;
  cabangId?: string | null;
  driverId?: string;
  kendaraanId?: string;
}): Promise<{
  parts: string[];
  dari: string;
  sampai: string;
}> {
  const def = periodeDefault();
  const dari = (f.dari || def.dari).trim();
  const sampai = (f.sampai || def.sampai).trim();
  const cleanDriverId =
    f.driverId && f.driverId !== "all" ? f.driverId.trim() : "";
  const cleanKendaraanId =
    f.kendaraanId && f.kendaraanId !== "all" ? f.kendaraanId.trim() : "";

  const [cabang, driver, kendaraan] = await Promise.all([
    f.cabangId
      ? prisma.cabang.findUnique({
          where: { id: f.cabangId },
          select: { nama: true },
        })
      : Promise.resolve(null),
    cleanDriverId
      ? prisma.user.findUnique({
          where: { id: cleanDriverId },
          select: { nama: true },
        })
      : Promise.resolve(null),
    cleanKendaraanId
      ? prisma.kendaraan.findUnique({
          where: { id: cleanKendaraanId },
          select: { nomorPolisi: true },
        })
      : Promise.resolve(null),
  ]);

  const parts: string[] = [];
  if (cabang?.nama) parts.push(`Cabang-${cabang.nama}`);
  if (driver?.nama) parts.push(driver.nama);
  if (kendaraan?.nomorPolisi) parts.push(kendaraan.nomorPolisi);
  if (parts.length === 0) parts.push("Semua");

  return { parts, dari, sampai };
}

export async function getAnalitik(f: FilterAnalitik): Promise<AnalitikDTO> {
  const { dariDate, sampaiDate, periodeLabel: basePeriode } = resolveRentangPeriode(f);
  const [cabangSuffix, trips] = await Promise.all([
    resolveCabangSuffix(f.cabangId),
    prisma.perjalanan.findMany({
      where: {
        status: "SELESAI",
        tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
        ...(f.kendaraanId ? { kendaraanId: f.kendaraanId } : {}),
        ...(f.driverId ? { driverId: f.driverId } : {}),
        ...(f.cabangId ? { cabangId: f.cabangId } : {}),
      },
      include: {
        cabang: { select: { nama: true } },
        kendaraan: {
          select: { nomorPolisi: true, standarKmPerLiter: true },
        },
        driver: { select: { nama: true } },
        laporan: { include: { biaya: { select: { kategori: true, nominal: true, liter: true } } } },
      },
      orderBy: { tanggalBerangkat: "asc" },
    }),
  ]);
  const periodeLabel = `${basePeriode} · ${cabangSuffix}`;

  const rows: RekapTripRow[] = trips.map((t) => {
    const biaya = t.laporan?.biaya ?? [];
    const biayaBbm = biaya
      .filter((b) => b.kategori === "BBM")
      .reduce((s, b) => s + Number(b.nominal), 0);
    const liter = biaya
      .filter((b) => b.kategori === "BBM")
      .reduce((s, b) => s + Number(b.liter ?? 0), 0);
    const totalRealisasi = Number(t.totalRealisasi ?? 0);
    const kmTempuh = (t.kmAkhir ?? t.kmAwal) - t.kmAwal;
    const standar = Number(t.kendaraan.standarKmPerLiter);
    const { rasio, anomali } = evaluasiEfisiensiBbm(kmTempuh, liter, standar);

    return {
      id: t.id,
      nomorSj: t.nomorSj,
      cabangNama: t.cabang?.nama ?? "Bekasi",
      tanggal: formatTanggalID(t.tanggalBerangkat),
      kendaraan: t.kendaraan.nomorPolisi,
      driver: t.driver.nama,
      kmTempuh,
      liter,
      rasio,
      standar,
      anomali,
      biayaBbm,
      biayaNonBbm: totalRealisasi - biayaBbm,
      totalRealisasi,
      selisih: Number(t.selisih ?? 0),
    };
  });

  const totalKm = rows.reduce((s, r) => s + r.kmTempuh, 0);
  const totalLiter = rows.reduce((s, r) => s + r.liter, 0);
  const standarTerisi = rows.filter((r) => r.standar > 0);
  const rasioStandar =
    standarTerisi.length > 0
      ? standarTerisi.reduce((s, r) => s + r.standar, 0) / standarTerisi.length
      : null;

  return {
    periodeLabel,
    rows,
    kpi: {
      totalRealisasi: rows.reduce((s, r) => s + r.totalRealisasi, 0),
      totalBbm: rows.reduce((s, r) => s + r.biayaBbm, 0),
      totalNonBbm: rows.reduce((s, r) => s + r.biayaNonBbm, 0),
      totalKm,
      totalLiter,
      rasioAktual: totalLiter > 0 ? totalKm / totalLiter : null,
      rasioStandar,
      jumlahTrip: rows.length,
      jumlahAnomali: rows.filter((r) => r.anomali).length,
    },
  };
}

export async function getOpsiFilter() {
  const [kendaraan, drivers, cabangs] = await Promise.all([
    prisma.kendaraan.findMany({
      select: { id: true, nomorPolisi: true },
      orderBy: { nomorPolisi: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "DRIVER" },
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
    prisma.cabang.findMany({
      select: { id: true, kode: true, nama: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return { kendaraan, drivers, cabangs };
}

export function buatCsv(d: AnalitikDTO): string {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const baris = [
    ["No. SJ", "Cabang", "Tanggal", "Armada", "Driver", "KM Tempuh", "Liter BBM",
    "KM/L Aktual", "KM/L Standar", "Anomali BBM", "Biaya BBM", "Biaya Non-BBM",
    "Total Realisasi", "Selisih (setor+/reimburse-)"].map(esc).join(";"),
    ...d.rows.map((r) =>
      [r.nomorSj, r.cabangNama, r.tanggal, r.kendaraan, r.driver, r.kmTempuh, r.liter,
      r.rasio !== null ? r.rasio.toFixed(2) : "-",
      r.standar > 0 ? r.standar.toFixed(2) : "-",
      r.anomali ? "YA" : "TIDAK",
      r.biayaBbm, r.biayaNonBbm, r.totalRealisasi, r.selisih].map(esc).join(";")
    ),
    "",
    [esc("TOTAL"), "", "", "", "", d.kpi.totalKm, d.kpi.totalLiter,
    d.kpi.rasioAktual !== null ? d.kpi.rasioAktual.toFixed(2) : "-", "", "",
    d.kpi.totalBbm, d.kpi.totalNonBbm, d.kpi.totalRealisasi, ""].join(";"),
  ];
  return "\uFEFF" + baris.join("\r\n");
}

export type TripDriverRow = {
  nomorSj: string;
  tanggal: string;
  kendaraan: string;
  kmAwal: number;
  kmAkhir: number;
  kmTempuh: number;
  liter: number;
  rasio: number | null;
  standar: number;
  anomali: boolean;
  uangJalan: number;
  uangDrop: number;
  totalTunai: number;
  biayaDriver: number;
  totalRealisasi: number;
  selisih: number;
  statusSettlement: "KEMBALIAN" | "NOMBOK" | "PAS";
};

export type LaporanDriverDTO = {
  driver: { nama: string; username: string; telepon: string | null };
  periodeLabel: string;
  rows: TripDriverRow[];
  total: {
    trip: number;
    km: number;
    liter: number;
    rasio: number | null;
    totalTunai: number;
    totalRealisasi: number;
    totalSelisih: number;
    anomali: number;
  };
};

export async function getLaporanDriver(f: {
  dari?: string;
  sampai?: string;
  driverId: string;
  kendaraanId?: string;
  cabangId?: string | null;
}): Promise<LaporanDriverDTO | null> {
  const { dariDate, sampaiDate, periodeLabel: basePeriode } = resolveRentangPeriode(f);

  const [driver, cabangSuffix] = await Promise.all([
    prisma.user.findFirst({
      where: { id: f.driverId, role: "DRIVER" },
      select: { nama: true, username: true, telepon: true },
    }),
    resolveCabangSuffix(f.cabangId),
  ]);
  if (!driver) return null;
  const periodeLabel = `${basePeriode} · ${cabangSuffix}`;

  const trips = await prisma.perjalanan.findMany({
    where: {
      driverId: f.driverId,
      ...(f.kendaraanId ? { kendaraanId: f.kendaraanId } : {}),
      ...(f.cabangId ? { cabangId: f.cabangId } : {}),
      status: "SELESAI",
      tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
    },
    include: {
      kendaraan: { select: { nomorPolisi: true, standarKmPerLiter: true } },
      tujuan: { select: { uangSatpam: true, uangGudang: true, statusDrop: true } },
      laporan: { include: { biaya: { select: { kategori: true, nominal: true, liter: true } } } },
    },
    orderBy: { tanggalBerangkat: "asc" },
  });

  const rows: TripDriverRow[] = trips.map((t) => {
    const kmAkhir = t.kmAkhir ?? t.kmAwal;
    const kmTempuh = kmAkhir - t.kmAwal;
    const biayaList = t.laporan?.biaya ?? [];
    const liter = biayaList
      .filter((b) => b.kategori === "BBM")
      .reduce((s, b) => s + Number(b.liter ?? 0), 0);
    const biayaDriver = biayaList.reduce((s, b) => s + Number(b.nominal), 0);
    const uangDrop = t.tujuan.reduce(
      (s, d) => s + Number(d.uangSatpam) + Number(d.uangGudang),
      0
    );
    const uangDropTerkirim = t.tujuan
      .filter((d) => d.statusDrop === "TERKIRIM")
      .reduce((s, d) => s + Number(d.uangSatpam) + Number(d.uangGudang), 0);
    const uangJalan = Number(t.uangJalan);
    const standar = Number(t.kendaraan.standarKmPerLiter);
    const { rasio, anomali } = evaluasiEfisiensiBbm(kmTempuh, liter, standar);
    const selisih = Number(t.selisih ?? 0);

    return {
      nomorSj: t.nomorSj,
      tanggal: formatTanggalID(t.tanggalBerangkat),
      kendaraan: t.kendaraan.nomorPolisi,
      kmAwal: t.kmAwal,
      kmAkhir,
      kmTempuh,
      liter,
      rasio,
      standar,
      anomali,
      uangJalan,
      uangDrop,
      totalTunai: uangJalan + uangDrop,
      biayaDriver,
      totalRealisasi: Number(t.totalRealisasi ?? uangDropTerkirim + biayaDriver),
      selisih,
      statusSettlement: selisih > 0 ? "KEMBALIAN" : selisih < 0 ? "NOMBOK" : "PAS",
    };
  });

  const totKm = rows.reduce((s, r) => s + r.kmTempuh, 0);
  const totLiter = rows.reduce((s, r) => s + r.liter, 0);

  return {
    driver,
    periodeLabel,
    rows,
    total: {
      trip: rows.length,
      km: totKm,
      liter: totLiter,
      rasio: totLiter > 0 ? totKm / totLiter : null,
      totalTunai: rows.reduce((s, r) => s + r.totalTunai, 0),
      totalRealisasi: rows.reduce((s, r) => s + r.totalRealisasi, 0),
      totalSelisih: rows.reduce((s, r) => s + r.selisih, 0),
      anomali: rows.filter((r) => r.anomali).length,
    },
  };
}

// ---------------------------------------------------------------
//  LAPORAN OPERASIONAL PERIODIK
// ---------------------------------------------------------------

export type OpsBarisCustomer = {
  driverId: string;
  driver: string;
  satpam: number;
  gudang: number;
  pakOgah: number;
  parkir: number;
  steam: number;
  servis: number;
  lain: number;
  total: number;
  jumlahTujuan: number;
  ketServis: string[];
  ketLain: string[];
  catatanDriver: string[];
};

export type OpsTotalCustomer = Pick<
  OpsBarisCustomer,
  "satpam" | "gudang" | "pakOgah" | "parkir" | "steam" | "servis" | "lain" | "total" | "jumlahTujuan"
>;

export type OpsBarisBbm = {
  driverId: string;
  driver: string;
  plat: string;
  jenisKendaraan: string;
  jenisBbm: string;
  totalBbm: number;
};

export type OpsBarisRute = {
  driverId: string;
  driver: string;
  tanggal: string;
  noSuratJalan: string;
  namaCustomer: string;
  wilayah: string;
};

export type OpsBarisParkir = {
  tanggal: string;
  driver: string;
  customer: string;
  nominal: number;
};

export type OpsBarisSjEksternal = {
  tanggal: string;
  nomorSj: string;
  pengirim: string;
  customer: string;
  keterangan: string;
  status: string;
};

export type LaporanOperasionalDTO = {
  periodeLabel: string;
  modeLabel: string;
  tabel1: OpsBarisCustomer[];
  total1: OpsTotalCustomer;
  tabel2: OpsBarisBbm[];
  total2Bbm: number;
  tabel3: OpsBarisRute[];
  tabel4: OpsBarisParkir[];
  tabel5: OpsBarisSjEksternal[];
};

function jenisBbmDariKeterangan(ket: string | null): string {
  if (!ket) return "(tidak dicatat)";
  const potong = ket.split(" @ ")[0]?.trim();
  return potong || "(tidak dicatat)";
}

function tambahKet(arr: string[], teks: string | null | undefined, nomorSj: string) {
  const t = (teks ?? "").trim();
  if (!t) return;
  const baris = `${nomorSj} — ${t}`;
  if (!arr.includes(baris)) arr.push(baris);
}

export async function getLaporanOperasional(f: {
  dari?: string;
  sampai?: string;
  driverId?: string;
  kendaraanId?: string;
  cabangId?: string | null;
}): Promise<LaporanOperasionalDTO> {
  const { dariDate, sampaiDate, startDate, endDate, periodeLabel: basePeriode } =
    resolveRentangPeriode(f);
  const perDriver = f.driverId && f.driverId !== "all" ? f.driverId : null;
  const perKendaraan =
    f.kendaraanId && f.kendaraanId !== "all" ? f.kendaraanId : null;

  const [cabangSuffix, trips] = await Promise.all([
    resolveCabangSuffix(f.cabangId),
    prisma.perjalanan.findMany({
      where: {
        status: "SELESAI",
        tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
        ...(perDriver ? { driverId: perDriver } : {}),
        ...(perKendaraan ? { kendaraanId: perKendaraan } : {}),
        ...(f.cabangId ? { cabangId: f.cabangId } : {}),
      },
      include: {
        driver: { select: { id: true, nama: true } },
        kendaraan: { select: { nomorPolisi: true, merk: true, tipe: true } },
        tujuan: {
          select: {
            id: true,
            uangSatpam: true,
            uangGudang: true,
            statusDrop: true,
            customer: { select: { nama: true, wilayah: true } },
            supplier: { select: { namaPt: true } },
          },
        },
        laporan: {
          include: {
            biaya: {
              select: {
                kategori: true,
                nominal: true,
                keterangan: true,
                tujuanPerjalananId: true,
              },
            },
          },
        },
      },
      orderBy: [{ driverId: "asc" }, { tanggalBerangkat: "asc" }],
    }),
  ]);
  const periodeLabel = `${basePeriode} · ${cabangSuffix}`;

  const peta1 = new Map<string, OpsBarisCustomer>();
  const peta2 = new Map<string, OpsBarisBbm>();
  const tabel3: OpsBarisRute[] = [];
  const tabel4: OpsBarisParkir[] = [];

  for (const t of trips) {
    const did = t.driver.id;

    // --- TABEL 3: RUTE ---
    const namaCustomers = t.tujuan
      .map(
        (tj) =>
          tj.customer?.nama ??
          (tj.supplier ? `[Supplier] ${tj.supplier.namaPt}` : "(Tanpa Nama)")
      )
      .join(" ; ");
    const wilayahs = t.tujuan
      .map((tj) => tj.customer?.wilayah || (tj.supplier ? "Master Supplier" : "-"))
      .join(" ; ");

    tabel3.push({
      driverId: did,
      driver: t.driver.nama,
      tanggal: formatTanggalID(t.tanggalBerangkat),
      noSuratJalan: t.nomorSj,
      namaCustomer: namaCustomers,
      wilayah: wilayahs,
    });

    let r1 = peta1.get(did);
    if (!r1) {
      r1 = {
        driverId: did,
        driver: t.driver.nama,
        satpam: 0,
        gudang: 0,
        pakOgah: 0,
        parkir: 0,
        steam: 0,
        servis: 0,
        lain: 0,
        total: 0,
        jumlahTujuan: 0,
        ketServis: [],
        ketLain: [],
        catatanDriver: [],
      };
      peta1.set(did, r1);
    }

    // Hanya tujuan yang benar-benar TERKIRIM yang sah memakai uang satpam & gudang
    for (const tj of t.tujuan) {
      if (tj.statusDrop === "TERKIRIM") {
        r1.satpam += Number(tj.uangSatpam);
        r1.gudang += Number(tj.uangGudang);
        r1.jumlahTujuan += 1;
      }
    }

    tambahKet(r1.catatanDriver, t.laporan?.catatanDriver, t.nomorSj);

    for (const b of t.laporan?.biaya ?? []) {
      const nom = Number(b.nominal);

      if (b.kategori === "PARKIR") {
        const dest = t.tujuan.find((x) => x.id === b.tujuanPerjalananId);
        tabel4.push({
          tanggal: formatTanggalID(t.tanggalBerangkat),
          driver: t.driver.nama,
          customer:
            dest?.customer?.nama ??
            (dest?.supplier ? `[Supplier] ${dest.supplier.namaPt}` : "(Di Luar Rute)"),
          nominal: nom,
        });
      }

      switch (b.kategori) {
        case "PAK_OGAH":
          r1.pakOgah += nom;
          break;
        case "PARKIR":
          r1.parkir += nom;
          break;
        case "STEAM":
          r1.steam += nom;
          break;
        case "SERVIS_DARURAT":
          r1.servis += nom;
          tambahKet(r1.ketServis, b.keterangan, t.nomorSj);
          break;
        case "LAINNYA":
          r1.lain += nom;
          tambahKet(r1.ketLain, b.keterangan, t.nomorSj);
          break;
        case "BBM": {
          const jenis = jenisBbmDariKeterangan(b.keterangan);
          const key = `${did}|${t.kendaraan.nomorPolisi}|${jenis}`;
          let r2 = peta2.get(key);
          if (!r2) {
            r2 = {
              driverId: did,
              driver: t.driver.nama,
              plat: t.kendaraan.nomorPolisi,
              jenisKendaraan: `${t.kendaraan.merk} ${t.kendaraan.tipe}`,
              jenisBbm: jenis,
              totalBbm: 0,
            };
            peta2.set(key, r2);
          }
          r2.totalBbm += nom;
          break;
        }
      }
    }
  }

  // --- TABEL 5: SJ EKSTERNAL (hanya tampil jika tidak sedang memfilter armada/driver internal tertentu) ---
  const sjEksternalRaw =
    perDriver || perKendaraan
      ? []
      : await prisma.suratJalanEksternal.findMany({
          where: {
            tanggal: {
              gte: startDate,
              lte: endDate,
            },
            ...(f.cabangId ? { cabangId: f.cabangId } : {}),
          },
          include: { customer: { select: { nama: true } } },
          orderBy: { tanggal: "desc" },
        });

  const tabel5: OpsBarisSjEksternal[] = sjEksternalRaw.map((d) => ({
    tanggal: formatTanggalID(d.tanggal),
    nomorSj: d.nomorSj,
    pengirim: `${d.namaPengirim} (${d.kategoriPengirim})`,
    customer: d.customer.nama,
    keterangan: d.keteranganBarang,
    status: d.status,
  }));

  const tabel1 = [...peta1.values()].map((r) => {
    r.total =
      r.satpam + r.gudang + r.pakOgah + r.parkir + r.steam + r.servis + r.lain;
    return r;
  });
  tabel1.sort((a, b) => a.driver.localeCompare(b.driver, "id"));

  const tabel2 = [...peta2.values()].sort(
    (a, b) => a.driver.localeCompare(b.driver, "id") || a.plat.localeCompare(b.plat)
  );

  const total1 = tabel1.reduce(
    (s, r) => ({
      satpam: s.satpam + r.satpam,
      gudang: s.gudang + r.gudang,
      pakOgah: s.pakOgah + r.pakOgah,
      parkir: s.parkir + r.parkir,
      steam: s.steam + r.steam,
      servis: s.servis + r.servis,
      lain: s.lain + r.lain,
      total: s.total + r.total,
      jumlahTujuan: s.jumlahTujuan + r.jumlahTujuan,
    }),
    {
      satpam: 0,
      gudang: 0,
      pakOgah: 0,
      parkir: 0,
      steam: 0,
      servis: 0,
      lain: 0,
      total: 0,
      jumlahTujuan: 0,
    }
  );

  const total2Bbm = tabel2.reduce((s, r) => s + r.totalBbm, 0);

  const labelParts: string[] = [];
  if (perKendaraan) {
    const k = await prisma.kendaraan.findUnique({
      where: { id: perKendaraan },
      select: { nomorPolisi: true },
    });
    labelParts.push(`Armada ${k?.nomorPolisi ?? ""}`.trim());
  }
  if (perDriver) {
    const d = await prisma.user.findUnique({
      where: { id: perDriver },
      select: { nama: true },
    });
    labelParts.push(`Driver ${d?.nama ?? ""}`.trim());
  }
  const modeLabel =
    labelParts.length > 0 ? labelParts.join(" · ") : "Semua Armada & Driver";

  return {
    periodeLabel,
    modeLabel,
    tabel1,
    total1,
    tabel2,
    total2Bbm,
    tabel3,
    tabel4,
    tabel5,
  };
}

// =====================================================================
//  LAPORAN AUDIT PARKIR (Khusus PDF Baru)
// =====================================================================
export type RekapParkirRow = { tanggal: string; driver: string; nominal: number };
export type GrupCustomerParkir = {
  customerNama: string;
  wilayah: string;
  riwayat: RekapParkirRow[];
};
export type LaporanAuditParkirDTO = {
  periodeLabel: string;
  grup: GrupCustomerParkir[];
};

export async function getLaporanAuditParkir(f: {
  dari?: string;
  sampai?: string;
  kendaraanId?: string;
  driverId?: string;
  cabangId?: string | null;
}): Promise<LaporanAuditParkirDTO> {
  const { dariDate, sampaiDate, periodeLabel: basePeriode } = resolveRentangPeriode(f);

  const [cabangSuffix, tujuans] = await Promise.all([
    resolveCabangSuffix(f.cabangId),
    prisma.tujuanPerjalanan.findMany({
      where: {
        statusDrop: "TERKIRIM",
        perjalanan: {
          status: "SELESAI",
          tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
          ...(f.kendaraanId ? { kendaraanId: f.kendaraanId } : {}),
          ...(f.driverId ? { driverId: f.driverId } : {}),
          ...(f.cabangId ? { cabangId: f.cabangId } : {}),
        },
      },
      include: {
        customer: { select: { id: true, nama: true, wilayah: true } },
        supplier: { select: { id: true, namaPt: true } },
        perjalanan: {
          include: {
            driver: { select: { nama: true } },
            laporan: {
              include: {
                biaya: {
                  where: { kategori: "PARKIR" },
                  select: { tujuanPerjalananId: true, nominal: true },
                },
              },
            },
          },
        },
      },
      orderBy: [
        { perjalanan: { tanggalBerangkat: "asc" } },
        { urutan: "asc" },
      ],
    }),
  ]);
  const periodeLabel = `${basePeriode} · ${cabangSuffix}`;

  const mapGrup = new Map<string, GrupCustomerParkir>();

  for (const tj of tujuans) {
    const custKey = tj.customerId
      ? `CUST:${tj.customerId}`
      : `SUPP:${tj.supplierId ?? tj.id}`;
    const custName =
      tj.customer?.nama ??
      (tj.supplier ? `[Supplier] ${tj.supplier.namaPt}` : "(Tanpa Tujuan)");
    const wilayah =
      tj.customer?.wilayah || (tj.supplier ? "Master Supplier" : "-");

    if (!mapGrup.has(custKey)) {
      mapGrup.set(custKey, { customerNama: custName, wilayah, riwayat: [] });
    }

    const biayaParkir = tj.perjalanan.laporan?.biaya.find(
      (b) => b.tujuanPerjalananId === tj.id
    );
    const nominal = biayaParkir ? Number(biayaParkir.nominal) : 0;

    mapGrup.get(custKey)!.riwayat.push({
      tanggal: formatTanggalID(tj.perjalanan.tanggalBerangkat),
      driver: tj.perjalanan.driver.nama,
      nominal,
    });
  }

  return {
    periodeLabel,
    grup: Array.from(mapGrup.values()).sort((a, b) =>
      a.customerNama.localeCompare(b.customerNama, "id-ID")
    ),
  };
}
