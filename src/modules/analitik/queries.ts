import { prisma } from "@/lib/db";
import { formatTanggalID, startOfDayWIB } from "@/lib/utils/date";

// =====================================================================
//  Analitik & Laporan Eksekutif (Blueprint 4.4 + 5.3.3)
//  Rekap trip SELESAI + KPI pengeluaran + efisiensi BBM per armada.
// =====================================================================

export type FilterAnalitik = {
  dari?: string;    // YYYY-MM-DD
  sampai?: string;  // YYYY-MM-DD
  kendaraanId?: string;
  driverId?: string;
};

export type RekapTripRow = {
  id: string;
  nomorSj: string;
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

export async function getAnalitik(f: FilterAnalitik): Promise<AnalitikDTO> {
  const { dari, sampai } = { ...periodeDefault(), ...f };
  // Rentang inklusif [dari 00:00, sampai 24:00) WIB
  const dariDate = startOfDayWIB(dari).toDate();
  const sampaiDate = startOfDayWIB(sampai).add(1, "day").toDate();

  const trips = await prisma.perjalanan.findMany({
    where: {
      status: "SELESAI",
      tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
      ...(f.kendaraanId ? { kendaraanId: f.kendaraanId } : {}),
      ...(f.driverId ? { driverId: f.driverId } : {}),
    },
    include: {
      kendaraan: {
        select: { nomorPolisi: true, standarKmPerLiter: true },
      },
      driver: { select: { nama: true } },
      laporan: { include: { biaya: { select: { kategori: true, nominal: true, liter: true } } } },
    },
    orderBy: { tanggalBerangkat: "asc" },
  });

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
    const rasio = liter > 0 ? kmTempuh / liter : null;
    const standar = Number(t.kendaraan.standarKmPerLiter);

    return {
      id: t.id,
      nomorSj: t.nomorSj,
      tanggal: formatTanggalID(t.tanggalBerangkat),
      kendaraan: t.kendaraan.nomorPolisi,
      driver: t.driver.nama,
      kmTempuh,
      liter,
      rasio,
      standar,
      anomali: rasio !== null && standar > 0 && rasio < standar * 0.8,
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
    periodeLabel: `${formatTanggalID(dari)} — ${formatTanggalID(sampai)}`,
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
  const [kendaraan, drivers] = await Promise.all([
    prisma.kendaraan.findMany({
      select: { id: true, nomorPolisi: true },
      orderBy: { nomorPolisi: "asc" },
    }),
    prisma.user.findMany({
      where: { role: "DRIVER" },
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);
  return { kendaraan, drivers };
}

export function buatCsv(d: AnalitikDTO): string {
  const esc = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  const baris = [
    ["No. SJ", "Tanggal", "Armada", "Driver", "KM Tempuh", "Liter BBM",
    "KM/L Aktual", "KM/L Standar", "Anomali BBM", "Biaya BBM", "Biaya Non-BBM",
    "Total Realisasi", "Selisih (setor+/reimburse-)"].map(esc).join(";"),
    ...d.rows.map((r) =>
      [r.nomorSj, r.tanggal, r.kendaraan, r.driver, r.kmTempuh, r.liter,
      r.rasio !== null ? r.rasio.toFixed(2) : "-",
      r.standar > 0 ? r.standar.toFixed(2) : "-",
      r.anomali ? "YA" : "TIDAK",
      r.biayaBbm, r.biayaNonBbm, r.totalRealisasi, r.selisih].map(esc).join(";")
    ),
    "",
    [esc("TOTAL"), "", "", "", d.kpi.totalKm, d.kpi.totalLiter,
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
}): Promise<LaporanDriverDTO | null> {
  const { dari, sampai } = { ...periodeDefault(), dari: f.dari || undefined, sampai: f.sampai || undefined };
  const dariDate = startOfDayWIB(dari ?? periodeDefault().dari).toDate();
  const sampaiDate = startOfDayWIB(sampai ?? periodeDefault().sampai)
    .add(1, "day")
    .toDate();

  const driver = await prisma.user.findFirst({
    where: { id: f.driverId, role: "DRIVER" },
    select: { nama: true, username: true, telepon: true },
  });
  if (!driver) return null;

  const trips = await prisma.perjalanan.findMany({
    where: {
      driverId: f.driverId,
      status: "SELESAI",
      tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
    },
    include: {
      kendaraan: { select: { nomorPolisi: true, standarKmPerLiter: true } },
      tujuan: { select: { uangSatpam: true, uangGudang: true } },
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
    const uangJalan = Number(t.uangJalan);
    const standar = Number(t.kendaraan.standarKmPerLiter);
    const rasio = liter > 0 ? kmTempuh / liter : null;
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
      anomali: rasio !== null && standar > 0 && rasio < standar * 0.8,
      uangJalan,
      uangDrop,
      totalTunai: uangJalan + uangDrop,
      biayaDriver,
      totalRealisasi: Number(t.totalRealisasi ?? uangDrop + biayaDriver),
      selisih,
      statusSettlement: selisih > 0 ? "KEMBALIAN" : selisih < 0 ? "NOMBOK" : "PAS",
    };
  });

  const totKm = rows.reduce((s, r) => s + r.kmTempuh, 0);
  const totLiter = rows.reduce((s, r) => s + r.liter, 0);

  return {
    driver,
    periodeLabel: `${formatTanggalID(dariDate)} — ${formatTanggalID(startOfDayWIB(sampai ?? periodeDefault().sampai).toDate())}`,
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

// 1. Tipe data baru untuk menampung Rute 
export type OpsBarisRute = {
  driverId: string;
  driver: string;
  tanggal: string;
  noSuratJalan: string;
  namaCustomer: string;
  wilayah: string;
};

// --- TAMBAHAN BARU: TIPE DATA TABEL 4 (PARKIR) & TABEL 5 (SJ EKSTERNAL) ---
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
  tabel4: OpsBarisParkir[];       // <--- TABEL 4 MASUK SINI
  tabel5: OpsBarisSjEksternal[];  // <--- TABEL 5 MASUK SINI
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
}): Promise<LaporanOperasionalDTO> {
  const dari = f.dari || periodeDefault().dari;
  const sampai = f.sampai || periodeDefault().sampai;
  const dariDate = startOfDayWIB(dari).toDate();
  const sampaiDate = startOfDayWIB(sampai).add(1, "day").toDate();
  const perDriver = f.driverId && f.driverId !== "all" ? f.driverId : null;

  const trips = await prisma.perjalanan.findMany({
    where: {
      status: "SELESAI",
      tanggalBerangkat: { gte: dariDate, lt: sampaiDate },
      ...(perDriver ? { driverId: perDriver } : {}),
    },
    include: {
      driver: { select: { id: true, nama: true } },
      kendaraan: { select: { nomorPolisi: true, merk: true, tipe: true } },
      tujuan: { 
        select: { 
          id: true, // <--- Wajib ditambah buat nyambungin data parkir
          uangSatpam: true, 
          uangGudang: true,
          customer: { select: { nama: true, wilayah: true } }
        } 
      },
      laporan: {
        include: {
          biaya: { select: { kategori: true, nominal: true, keterangan: true, tujuanPerjalananId: true } }, // <--- Wajib ditambah
        },
      },
    },
    orderBy: [{ driverId: "asc" }, { tanggalBerangkat: "asc" }],
  });

  const peta1 = new Map<string, OpsBarisCustomer>();
  const peta2 = new Map<string, OpsBarisBbm>();
  const tabel3: OpsBarisRute[] = []; 
  const tabel4: OpsBarisParkir[] = []; // <--- Wadah kosong buat Parkir

  for (const t of trips) {
    const did = t.driver.id;

    // --- LOGIK ISI TABEL 3 RUTE ---
    const namaCustomers = t.tujuan.map(tj => tj.customer?.nama || "(Tanpa Nama)").join(" ; ");
    const wilayahs = t.tujuan.map(tj => tj.customer?.wilayah || "-").join(" ; ");
    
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
        satpam: 0, gudang: 0, pakOgah: 0, parkir: 0,
        steam: 0, servis: 0, lain: 0, total: 0, jumlahTujuan: 0,
        ketServis: [], ketLain: [], catatanDriver: [],
      };
      peta1.set(did, r1);
    }
    for (const tj of t.tujuan) {
      r1.satpam += Number(tj.uangSatpam);
      r1.gudang += Number(tj.uangGudang);
    }
    r1.jumlahTujuan += t.tujuan.length;

    tambahKet(r1.catatanDriver, t.laporan?.catatanDriver, t.nomorSj);

    for (const b of t.laporan?.biaya ?? []) {
      const nom = Number(b.nominal);

      // --- LOGIK ISI TABEL 4 PARKIR ---
      if (b.kategori === "PARKIR") {
        const dest = t.tujuan.find((x) => x.id === b.tujuanPerjalananId);
        tabel4.push({
          tanggal: formatTanggalID(t.tanggalBerangkat),
          driver: t.driver.nama,
          customer: dest?.customer?.nama || "(Di Luar Rute)",
          nominal: nom,
        });
      }

      switch (b.kategori) {
        case "PAK_OGAH": r1.pakOgah += nom; break;
        case "PARKIR": r1.parkir += nom; break;
        case "STEAM": r1.steam += nom; break;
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

// --- LOGIK ISI TABEL 5 SJ EKSTERNAL ---
  // Kita perlebar jaring pencarian +/- 1 hari buat ngakalin jebakan UTC di @db.Date
  // Dan kita tarik juga berdasarkan createdAt (waktu input asli di sistem)
  const sjEksternalRaw = await prisma.suratJalanEksternal.findMany({
    where: { 
      OR: [
        { 
          tanggal: { 
            gte: startOfDayWIB(dari).subtract(1, "day").toDate(), 
            lte: startOfDayWIB(sampai).add(1, "day").toDate() 
          } 
        },
        { 
          createdAt: { 
            gte: dariDate, 
            lt: sampaiDate 
          } 
        }
      ]
    },
    include: { customer: { select: { nama: true } } },
    orderBy: { tanggal: "desc" }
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
    r.total = r.satpam + r.gudang + r.pakOgah + r.parkir + r.steam + r.servis + r.lain;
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
    { satpam: 0, gudang: 0, pakOgah: 0, parkir: 0, steam: 0, servis: 0, lain: 0, total: 0, jumlahTujuan: 0 }
  );

  const total2Bbm = tabel2.reduce((s, r) => s + r.totalBbm, 0);

  let modeLabel = "Semua Driver";
  if (perDriver) {
    const d = await prisma.user.findUnique({
      where: { id: perDriver },
      select: { nama: true },
    });
    modeLabel = d?.nama ?? "Driver";
  }

  return {
    periodeLabel: `${formatTanggalID(dariDate)} — ${formatTanggalID(startOfDayWIB(sampai).toDate())}`,
    modeLabel,
    tabel1,
    total1,
    tabel2,
    total2Bbm,
    tabel3, 
    tabel4, // <--- Data Parkir dikirim ke PDF
    tabel5, // <--- Data SJ Eksternal dikirim ke PDF
  };
}


// =====================================================================
//  LAPORAN AUDIT PARKIR (Khusus PDF Baru)
// =====================================================================
export type RekapParkirRow = { tanggal: string; driver: string; nominal: number; };
export type GrupCustomerParkir = { customerNama: string; wilayah: string; riwayat: RekapParkirRow[]; };
export type LaporanAuditParkirDTO = { periodeLabel: string; grup: GrupCustomerParkir[]; };

export async function getLaporanAuditParkir(f: { dari?: string; sampai?: string; }): Promise<LaporanAuditParkirDTO> {
  const dari = f.dari || periodeDefault().dari;
  const sampai = f.sampai || periodeDefault().sampai;
  const dariDate = startOfDayWIB(dari).toDate();
  const sampaiDate = startOfDayWIB(sampai).add(1, "day").toDate();

  // Tarik SEMUA titik tujuan yang status tripnya SELESAI
  const tujuans = await prisma.tujuanPerjalanan.findMany({
    where: { perjalanan: { status: "SELESAI", tanggalBerangkat: { gte: dariDate, lt: sampaiDate } } },
    include: {
      customer: { select: { nama: true, wilayah: true } },
      perjalanan: {
        include: {
          driver: { select: { nama: true } },
          // Tarik biaya parkir yang spesifik nempel ke titik ini
          laporan: { include: { biaya: { where: { kategori: "PARKIR" }, select: { tujuanPerjalananId: true, nominal: true } } } }
        }
      }
    },
    orderBy: [{ customer: { nama: "asc" } }, { perjalanan: { tanggalBerangkat: "asc" } }]
  });

  const mapGrup = new Map<string, GrupCustomerParkir>();

  for (const tj of tujuans) {
    const custName = tj.customer?.nama || "(Tanpa Customer)";
    const wilayah = tj.customer?.wilayah || "-";
    
    if (!mapGrup.has(custName)) {
      mapGrup.set(custName, { customerNama: custName, wilayah, riwayat: [] });
    }

    const biayaParkir = tj.perjalanan.laporan?.biaya.find(b => b.tujuanPerjalananId === tj.id);
    const nominal = biayaParkir ? Number(biayaParkir.nominal) : 0; // Jika tidak nginput, Rp 0

    mapGrup.get(custName)!.riwayat.push({
      tanggal: formatTanggalID(tj.perjalanan.tanggalBerangkat),
      driver: tj.perjalanan.driver.nama,
      nominal
    });
  }

  return {
    periodeLabel: `${formatTanggalID(dariDate)} — ${formatTanggalID(startOfDayWIB(sampai).toDate())}`,
    grup: Array.from(mapGrup.values()),
  };
}