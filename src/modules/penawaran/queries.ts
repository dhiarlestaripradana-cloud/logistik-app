import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  formatDateInputWIB,
  formatTanggalID,
  formatWaktuWIB,
  parseDateOnlyUTC,
  toMoney,
} from "@/lib/utils/date";
import { hitungHargaJualItem, hitungHppProdukMixing } from "./schema";

// =====================================================================
//  QUERIES MODUL PENAWARAN & KATALOG HPP (Plain-Serializable DTOs)
// =====================================================================

export type BahanMurniOpsiDTO = {
  id: string;
  kodeBahan: string;
  nama: string;
  satuan: string;
  hppPerSatuan: number; // = hargaSupplier
  supplierId?: string | null;
  namaSupplier?: string | null;
};

export type BahanMentahOpsiDTO = BahanMurniOpsiDTO;

export type ProdukMixingOpsiDTO = {
  id: string;
  kodeProduk: string;
  namaProduk: string;
  targetVolume: number;
  satuanTarget: string;
  hppPerSatuan: number; // Dihitung dinamis dari Σ(takaran × hargaSupplier) / targetVolume
  jumlahKomponen: number;
};

export type CustomerPenawaranOpsiDTO = {
  id: string;
  kodeCustomer: string;
  nama: string;
  wilayah: string;
  pic: string | null;
  sales: string | null;
};

export type SupplierPenawaranOpsiDTO = {
  id: string;
  namaPt: string;
  pic: string | null;
  kontak: string | null;
};

export type KatalogPenawaranDTO = {
  produkList: ProdukMixingOpsiDTO[];
  bahanList: BahanMurniOpsiDTO[];
  customerList: CustomerPenawaranOpsiDTO[];
  supplierList: SupplierPenawaranOpsiDTO[];
};

/**
 * Mengambil opsi katalog Produk Racikan, Bahan Murni AKTIF, Master Customer AKTIF,
 * dan Master Supplier untuk form pembuatan Surat Penawaran maupun Katalog Harga.
 */
export async function getKatalogPenawaran(): Promise<KatalogPenawaranDTO> {
  const [produkRows, bahanRows, customerRows, supplierRows] = await Promise.all([
    prisma.produkMixing.findMany({
      where: { isActive: true },
      include: {
        komponen: {
          include: {
            bahan: { select: { hargaSupplier: true } },
          },
        },
      },
      orderBy: { namaProduk: "asc" },
    }),
    prisma.bahanMurni.findMany({
      where: { isActive: true },
      include: {
        supplier: { select: { id: true, namaPt: true } },
      },
      orderBy: { nama: "asc" },
    }),
    prisma.customer.findMany({
      where: { isActive: true },
      select: {
        id: true,
        kodeCustomer: true,
        nama: true,
        wilayah: true,
        pic: true,
        sales: true,
      },
      orderBy: { nama: "asc" },
    }),
    prisma.supplier.findMany({
      select: {
        id: true,
        namaPt: true,
        pic: true,
        kontak: true,
      },
      orderBy: { namaPt: "asc" },
    }),
  ]);

  const produkList: ProdukMixingOpsiDTO[] = produkRows.map((p) => {
    const hppPerSatuan = hitungHppProdukMixing(
      p.targetVolume,
      p.komponen.map((k) => ({
        takaran: k.takaran,
        hargaSupplier: Number(k.bahan.hargaSupplier),
      }))
    );

    return {
      id: p.id,
      kodeProduk: p.kodeProduk,
      namaProduk: p.namaProduk,
      targetVolume: p.targetVolume,
      satuanTarget: p.satuanTarget,
      hppPerSatuan,
      jumlahKomponen: p.komponen.length,
    };
  });

  const bahanList: BahanMurniOpsiDTO[] = bahanRows.map((b) => ({
    id: b.id,
    kodeBahan: b.kodeBahan,
    nama: b.nama,
    satuan: b.satuan,
    hppPerSatuan: toMoney(Number(b.hargaSupplier)),
    supplierId: b.supplierId ?? null,
    namaSupplier: b.supplier?.namaPt ?? null,
  }));

  const customerList: CustomerPenawaranOpsiDTO[] = customerRows.map((c) => ({
    id: c.id,
    kodeCustomer: c.kodeCustomer,
    nama: c.nama,
    wilayah: c.wilayah,
    pic: c.pic,
    sales: c.sales,
  }));

  const supplierList: SupplierPenawaranOpsiDTO[] = supplierRows.map((s) => ({
    id: s.id,
    namaPt: s.namaPt,
    pic: s.pic,
    kontak: s.kontak,
  }));

  return { produkList, bahanList, customerList, supplierList };
}

// =====================================================================
//  DTO & QUERIES OP DASHBOARD PENAWARAN (MATA ELANG & RAHASIA DAPUR)
// =====================================================================

export type PenawaranItemRahasiaDTO = {
  id: string;
  produkId: string | null;
  bahanMurniId: string | null;
  kodeBarang: string;
  namaBarang: string;
  namaAlias: string | null;
  tipeBarang: "Produk Racikan" | "Bahan Murni";
  satuan: string;
  qty: number;
  hppSnapshot: number;
  hppTerbaru: number;
  selisihHpp: number;
  markupPersen: number;
  ongkirPerSatuan: number;
  totalOngkir: number;
  hargaSatuanSetelahMarkup: number;
  kemasanDariKita: boolean;
  namaKemasan: string | null;
  biayaKemasanSatuan: number;
  qtyKemasan: number;
  totalBiayaKemasan: number;
  crnPerUnit: number;
  totalCrn: number;
  hargaSatuanAkhir: number;
  hargaJualFinal: number;
  marginAktualTotal: number;
};

export type SuratPenawaranListDTO = {
  id: string;
  nomorSurat: string;
  cabangHargaId: string | null;
  cabangHargaNama: string | null;
  namaCustomer: string;
  namaSales: string | null;
  picCustomer: string | null;
  tanggal: string;
  tanggalISO: string;
  status: string;
  catatan: string | null;
  jumlahItem: number;
  ringkasanBarang: string;
  items: PenawaranItemRahasiaDTO[];
  subtotal: number;
  totalModalHpp: number;
  totalModalHppTerbaru: number;
  totalOngkirSemua: number;
  totalKemasanSemua: number;
  totalCrnSemua: number;
  estimasiLabaBersih: number;
  estimasiLabaAktual: number;
  hasKenaikanHpp: boolean;
  isRugiAktual: boolean;
  pajakPersen: number;
  nominalPajak: number;
  grandTotal: number;
  jadwalSalesAktif?: {
    nomorKunjungan: string;
    salesNama: string;
    status: string;
  } | null;
};

export type AlertHargaDealDTO = {
  id: string;
  penawaranId: string;
  nomorSurat: string;
  tanggalDeal: string;
  namaCustomer: string;
  cabangHargaId: string | null;
  barangKey: string; // "PRODUK:<id>" | "BAHAN:<id>"
  kodeBarang: string;
  namaBarang: string;
  satuan: string;
  hargaDealNetSatuan: number;
  hppSaatDeal: number;
  hppTerbaru: number;
  selisihHpp: number;
  marginAktualSatuan: number;
  marginAktualPersen: number;
  level: "MERAH" | "KUNING";
  alasan: string;
};

export type FilterPenawaranParams = {
  customer?: string;
  barang?: string; // format: "PRODUK:<id>" | "BAHAN:<id>" atau id langsung
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
};

export type PenawaranFilterOptionsDTO = {
  customers: string[];
  barangOpsi: {
    value: string; // "PRODUK:<id>" | "BAHAN:<id>"
    kode: string;
    nama: string;
    tipe: "Produk Racikan" | "Bahan Murni";
  }[];
};

export async function getPenawaranFilterOptions(): Promise<PenawaranFilterOptionsDTO> {
  const [customerRows, produkRows, bahanRows] = await Promise.all([
    prisma.suratPenawaran.findMany({
      select: { namaCustomer: true },
      distinct: ["namaCustomer"],
      orderBy: { namaCustomer: "asc" },
    }),
    prisma.produkMixing.findMany({
      select: { id: true, kodeProduk: true, namaProduk: true },
      orderBy: { namaProduk: "asc" },
    }),
    prisma.bahanMurni.findMany({
      select: { id: true, kodeBahan: true, nama: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  return {
    customers: customerRows.map((c) => c.namaCustomer),
    barangOpsi: [
      ...produkRows.map((p) => ({
        value: `PRODUK:${p.id}`,
        kode: p.kodeProduk.replace(/_archived_\d+$/, ""),
        nama: p.namaProduk,
        tipe: "Produk Racikan" as const,
      })),
      ...bahanRows.map((b) => ({
        value: `BAHAN:${b.id}`,
        kode: b.kodeBahan.replace(/_archived_\d+$/, ""),
        nama: b.nama,
        tipe: "Bahan Murni" as const,
      })),
    ],
  };
}

/**
 * Mengambil peta HPP terbaru real-time seluruh ProdukMixing & BahanMurni
 * (dipakai untuk Radar HPP Terbaru di /penawaran, Dashboard, & Verifikasi Nego Sales).
 */
export async function getLiveHppMaps(): Promise<{
  produkHppMap: Map<string, number>;
  bahanHppMap: Map<string, number>;
}> {
  const [produkRows, bahanRows] = await Promise.all([
    prisma.produkMixing.findMany({
      include: {
        komponen: {
          include: {
            bahan: { select: { hargaSupplier: true } },
          },
        },
      },
    }),
    prisma.bahanMurni.findMany({
      select: { id: true, hargaSupplier: true },
    }),
  ]);

  const produkHppMap = new Map<string, number>();
  for (const p of produkRows) {
    produkHppMap.set(
      p.id,
      hitungHppProdukMixing(
        p.targetVolume,
        p.komponen.map((k) => ({
          takaran: k.takaran,
          hargaSupplier: Number(k.bahan.hargaSupplier),
        }))
      )
    );
  }

  const bahanHppMap = new Map<string, number>();
  for (const b of bahanRows) {
    bahanHppMap.set(b.id, toMoney(Number(b.hargaSupplier)));
  }

  return { produkHppMap, bahanHppMap };
}

export async function getSuratPenawaranList(
  filter?: FilterPenawaranParams
): Promise<SuratPenawaranListDTO[]> {
  const where: Prisma.SuratPenawaranWhereInput = {};

  if (filter?.customer && filter.customer.trim() !== "") {
    where.namaCustomer = {
      contains: filter.customer.trim(),
      mode: "insensitive",
    };
  }

  if (filter?.barang && filter.barang.trim() !== "") {
    const raw = filter.barang.trim();
    if (raw.startsWith("PRODUK:")) {
      const produkId = raw.slice("PRODUK:".length);
      if (produkId) {
        where.items = { some: { produkId } };
      }
    } else if (raw.startsWith("BAHAN:")) {
      const bahanMurniId = raw.slice("BAHAN:".length);
      if (bahanMurniId) {
        where.items = { some: { bahanMurniId } };
      }
    } else {
      where.items = {
        some: {
          OR: [{ produkId: raw }, { bahanMurniId: raw }],
        },
      };
    }
  }

  // Filter Rentang Tanggal (Start Date - End Date)
  const dateFilter: Prisma.DateTimeFilter = {};
  if (filter?.startDate && /^\d{4}-\d{2}-\d{2}$/.test(filter.startDate.trim())) {
    dateFilter.gte = parseDateOnlyUTC(filter.startDate.trim());
  }
  if (filter?.endDate && /^\d{4}-\d{2}-\d{2}$/.test(filter.endDate.trim())) {
    dateFilter.lte = parseDateOnlyUTC(filter.endDate.trim());
  }
  if (dateFilter.gte || dateFilter.lte) {
    where.tanggal = dateFilter;
  }

  const [rows, { produkHppMap, bahanHppMap }] = await Promise.all([
    prisma.suratPenawaran.findMany({
      where,
      include: {
        cabangHarga: { select: { id: true, nama: true, kode: true } },
        kunjunganSales: {
          where: {
            status: {
              in: [
                "TERJADWAL",
                "MENUNGGU_VERIFIKASI_NEGO",
                "MENUNGGU_VERIFIKASI_BATAL",
              ],
            },
          },
          select: {
            nomorKunjungan: true,
            status: true,
            sales: { select: { nama: true } },
          },
          take: 1,
        },
        items: {
          include: {
            produk: {
              select: { kodeProduk: true, namaProduk: true, satuanTarget: true },
            },
            bahanMurni: {
              select: { kodeBahan: true, nama: true, satuan: true },
            },
          },
        },
      },
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    }),
    getLiveHppMaps(),
  ]);

  // Fallback baca nama_alias langsung dari DB jika PrismaClient di memori dev server belum di-restart
  const allItemIds = rows.flatMap((r) => r.items.map((it) => it.id));
  const aliasMap = new Map<string, string | null>();
  if (allItemIds.length > 0) {
    const rawAliases = await prisma.$queryRaw<
      { id: string; nama_alias: string | null }[]
    >`SELECT id, nama_alias FROM penawaran_item`;
    for (const row of rawAliases) {
      aliasMap.set(row.id, row.nama_alias);
    }
  }

  return rows.map((r) => {
    const items: PenawaranItemRahasiaDTO[] = r.items.map((it) => {
      const isProduk = Boolean(it.produkId);
      const kodeRaw =
        it.produk?.kodeProduk ?? it.bahanMurni?.kodeBahan ?? "-";
      const kodeBarang = kodeRaw.replace(/_archived_\d+$/, "");
      const namaBarang =
        it.produk?.namaProduk ?? it.bahanMurni?.nama ?? "Item Tanpa Nama";
      const satuan =
        it.produk?.satuanTarget ?? it.bahanMurni?.satuan ?? "Satuan";

      const qty = Number(it.qty) || 0;
      const hppSnapshot = toMoney(Number(it.hppSnapshot));
      const hppTerbaru = isProduk
        ? (produkHppMap.get(it.produkId!) ?? hppSnapshot)
        : it.bahanMurniId
          ? (bahanHppMap.get(it.bahanMurniId) ?? hppSnapshot)
          : hppSnapshot;
      const selisihHpp = toMoney(hppTerbaru - hppSnapshot);

      const markupPersen = Number(it.markupPersen) || 0;
      const ongkirPerSatuan = toMoney(Number(it.ongkirPerSatuan ?? 0));
      const crnPerUnit = toMoney(Number(it.crnPerUnit));
      const biayaKemasanSatuan = toMoney(Number(it.biayaKemasan));
      const qtyKemasan = it.kemasanDariKita
        ? Math.max(1, Number(it.qtyKemasan ?? 1))
        : 0;

      const kalkulasi = hitungHargaJualItem({
        hppSnapshot,
        qty,
        markupPersen,
        ongkirPerSatuan,
        crnPerUnit,
        kemasanDariKita: it.kemasanDariKita,
        biayaKemasan: biayaKemasanSatuan,
        qtyKemasan: qtyKemasan || 1,
      });

      const hargaJualFinal = toMoney(Number(it.hargaJualFinal));
      const hargaSatuanAkhir =
        qty > 0 ? toMoney(hargaJualFinal / qty) : kalkulasi.hargaSatuanMelebur;
      const marginAktualTotal = toMoney(
        hargaJualFinal -
          (hppTerbaru * qty +
            kalkulasi.totalOngkir +
            kalkulasi.totalBiayaKemasan +
            kalkulasi.totalCrn)
      );

      return {
        id: it.id,
        produkId: it.produkId,
        bahanMurniId: it.bahanMurniId,
        kodeBarang,
        namaBarang,
        namaAlias: it.namaAlias ?? aliasMap.get(it.id) ?? null,
        tipeBarang: isProduk ? "Produk Racikan" : "Bahan Murni",
        satuan,
        qty,
        hppSnapshot,
        hppTerbaru,
        selisihHpp,
        markupPersen,
        ongkirPerSatuan,
        totalOngkir: kalkulasi.totalOngkir,
        hargaSatuanSetelahMarkup: kalkulasi.hargaSatuanSetelahMarkup,
        kemasanDariKita: it.kemasanDariKita,
        namaKemasan: it.namaKemasan,
        biayaKemasanSatuan,
        qtyKemasan,
        totalBiayaKemasan: kalkulasi.totalBiayaKemasan,
        crnPerUnit,
        totalCrn: kalkulasi.totalCrn,
        hargaSatuanAkhir,
        hargaJualFinal,
        marginAktualTotal,
      };
    });

    const subtotal = toMoney(
      items.reduce((sum, it) => sum + it.hargaJualFinal, 0)
    );
    const totalModalHpp = toMoney(
      items.reduce((sum, it) => sum + it.hppSnapshot * it.qty, 0)
    );
    const totalModalHppTerbaru = toMoney(
      items.reduce((sum, it) => sum + it.hppTerbaru * it.qty, 0)
    );
    const totalOngkirSemua = toMoney(
      items.reduce((sum, it) => sum + it.totalOngkir, 0)
    );
    const totalKemasanSemua = toMoney(
      items.reduce((sum, it) => sum + it.totalBiayaKemasan, 0)
    );
    const totalCrnSemua = toMoney(
      items.reduce((sum, it) => sum + it.totalCrn, 0)
    );
    const estimasiLabaBersih = toMoney(
      subtotal -
        (totalModalHpp + totalOngkirSemua + totalKemasanSemua + totalCrnSemua)
    );
    const estimasiLabaAktual = toMoney(
      subtotal -
        (totalModalHppTerbaru +
          totalOngkirSemua +
          totalKemasanSemua +
          totalCrnSemua)
    );
    const hasKenaikanHpp = items.some((it) => it.selisihHpp > 0);
    const isRugiAktual = totalModalHppTerbaru > 0 && estimasiLabaAktual <= 0;

    // Samakan pembulatan per baris dengan PDF Surat Penawaran agar 0 selisih Rp 1
    const ppnMult = r.pajakPersen > 0 ? 1 + r.pajakPersen / 100 : 1;
    const grandTotal = toMoney(
      items.reduce((sum, it) => sum + toMoney(it.hargaJualFinal * ppnMult), 0)
    );
    const nominalPajak = toMoney(grandTotal - subtotal);
    const ringkasanBarang = items
      .map((it) =>
        it.namaAlias && it.namaAlias.trim() !== ""
          ? `${it.namaBarang} (PDF: ${it.namaAlias})`
          : it.namaBarang
      )
      .join(", ");

    return {
      id: r.id,
      nomorSurat: r.nomorSurat,
      cabangHargaId: r.cabangHargaId ?? null,
      cabangHargaNama: r.cabangHarga?.nama ?? null,
      namaCustomer: r.namaCustomer,
      namaSales: r.namaSales,
      picCustomer: r.picCustomer,
      tanggal: formatTanggalID(r.tanggal),
      tanggalISO: formatDateInputWIB(r.tanggal),
      status: r.status,
      catatan: r.catatan,
      jumlahItem: items.length,
      ringkasanBarang,
      items,
      subtotal,
      totalModalHpp,
      totalModalHppTerbaru,
      totalOngkirSemua,
      totalKemasanSemua,
      totalCrnSemua,
      estimasiLabaBersih,
      estimasiLabaAktual,
      hasKenaikanHpp,
      isRugiAktual,
      pajakPersen: r.pajakPersen,
      nominalPajak,
      grandTotal,
      jadwalSalesAktif: r.kunjunganSales[0]
        ? {
            nomorKunjungan: r.kunjunganSales[0].nomorKunjungan,
            salesNama: r.kunjunganSales[0].sales.nama,
            status: r.kunjunganSales[0].status,
          }
        : null,
    };
  });
}

/**
 * Radar Harga DEAL Kedaluwarsa (Khusus Super Admin):
 * Memeriksa SPH DEAL terbaru per (Customer Aktif + Barang).
 * Jika kenaikan harga Bahan Murni membuat margin aktual <= 0 (RUGI) atau < 5% (MENIPIS),
 * sistem mengeluarkan alert agar Owner segera menerbitkan Surat Penawaran baru.
 * Begitu Customer tersebut punya SPH DEAL baru yang sudah aman, alert lama otomatis hilang!
 */
export async function getAlertHargaDealKedaluwarsa(): Promise<AlertHargaDealDTO[]> {
  const [customersAktif, allDeals] = await Promise.all([
    prisma.customer.findMany({
      where: { isActive: true },
      select: { nama: true },
    }),
    getSuratPenawaranList(),
  ]);

  const activeCustomerSet = new Set(
    customersAktif.map((c) => c.nama.trim().toLowerCase())
  );

  // Urutan getSuratPenawaranList() sudah tanggal DESC, createdAt DESC -> entri pertama per (customer+barang) adalah DEAL terbaru!
  const seenKey = new Set<string>();
  const alerts: AlertHargaDealDTO[] = [];

  for (const sph of allDeals) {
    if (sph.status !== "DEAL") continue;
    const custKey = sph.namaCustomer.trim().toLowerCase();
    if (!activeCustomerSet.has(custKey)) continue;

    for (const it of sph.items) {
      const barangKey = it.produkId
        ? `PRODUK:${it.produkId}`
        : it.bahanMurniId
          ? `BAHAN:${it.bahanMurniId}`
          : null;
      if (!barangKey || it.qty <= 0) continue;

      const pairKey = `${custKey}|${barangKey}`;
      if (seenKey.has(pairKey)) continue; // Sudah ada DEAL lebih baru untuk customer+barang ini
      seenKey.add(pairKey);

      const hargaDealNetSatuan = toMoney(
        (it.hargaJualFinal -
          it.totalBiayaKemasan -
          it.totalCrn -
          it.totalOngkir) /
          it.qty
      );
      const marginAktualSatuan = toMoney(hargaDealNetSatuan - it.hppTerbaru);
      const marginAktualPersen =
        it.hppTerbaru > 0
          ? Number(((marginAktualSatuan / it.hppTerbaru) * 100).toFixed(1))
          : 0;

      if (marginAktualSatuan <= 0) {
        alerts.push({
          id: `${sph.id}-${it.id}`,
          penawaranId: sph.id,
          nomorSurat: sph.nomorSurat,
          tanggalDeal: sph.tanggal,
          namaCustomer: sph.namaCustomer,
          cabangHargaId: sph.cabangHargaId,
          barangKey,
          kodeBarang: it.kodeBarang,
          namaBarang: it.namaBarang,
          satuan: it.satuan,
          hargaDealNetSatuan,
          hppSaatDeal: it.hppSnapshot,
          hppTerbaru: it.hppTerbaru,
          selisihHpp: it.selisihHpp,
          marginAktualSatuan,
          marginAktualPersen,
          level: "MERAH",
          alasan:
            "Harga DEAL lama sudah di bawah / sama dengan HPP terbaru — wajib buat penawaran baru!",
        });
      } else if (it.selisihHpp > 0 && marginAktualPersen < 5) {
        alerts.push({
          id: `${sph.id}-${it.id}`,
          penawaranId: sph.id,
          nomorSurat: sph.nomorSurat,
          tanggalDeal: sph.tanggal,
          namaCustomer: sph.namaCustomer,
          cabangHargaId: sph.cabangHargaId,
          barangKey,
          kodeBarang: it.kodeBarang,
          namaBarang: it.namaBarang,
          satuan: it.satuan,
          hargaDealNetSatuan,
          hppSaatDeal: it.hppSnapshot,
          hppTerbaru: it.hppTerbaru,
          selisihHpp: it.selisihHpp,
          marginAktualSatuan,
          marginAktualPersen,
          level: "KUNING",
          alasan: `HPP bahan naik — margin tinggal ${marginAktualPersen}%, pertimbangkan penawaran baru.`,
        });
      }
    }
  }

  return alerts.sort((a, b) => {
    if (a.level !== b.level) return a.level === "MERAH" ? -1 : 1;
    return a.marginAktualSatuan - b.marginAktualSatuan;
  });
}

export async function getSuratPenawaranById(
  id: string
): Promise<SuratPenawaranListDTO | null> {
  const row = await prisma.suratPenawaran.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!row) return null;
  const all = await getSuratPenawaranList();
  return all.find((x) => x.id === id) ?? null;
}

// =====================================================================
//  QUERIES MASTER DATA: SUPPLIER, BAHAN MURNI & DAPUR PRODUK MIXING
// =====================================================================

export type SupplierBarangItemDTO = {
  id: string;
  kodeBahan: string;
  kodeBahanBersih: string;
  nama: string;
  satuan: string;
  hargaSupplier: number;
  isActive: boolean;
  updatedAtLabel: string;
};

export type SupplierMasterDTO = {
  id: string;
  namaPt: string;
  pic: string | null;
  kontak: string | null;
  alamat: string | null;
  jumlahBarangAktif: number;
  jumlahBarangTotal: number;
  barangList: SupplierBarangItemDTO[];
  createdAtLabel: string;
  updatedAtLabel: string;
};

export type SupplierOptionDTO = {
  id: string;
  namaPt: string;
  pic: string | null;
  kontak: string | null;
};

export async function getSupplierMasterList(): Promise<SupplierMasterDTO[]> {
  const rows = await prisma.supplier.findMany({
    include: {
      bahanMurni: {
        orderBy: [{ isActive: "desc" }, { kodeBahan: "asc" }],
      },
    },
    orderBy: { namaPt: "asc" },
  });

  return rows.map((s) => {
    const barangList: SupplierBarangItemDTO[] = s.bahanMurni.map((b) => ({
      id: b.id,
      kodeBahan: b.kodeBahan,
      kodeBahanBersih: b.kodeBahan.replace(/_archived_\d+$/, ""),
      nama: b.nama,
      satuan: b.satuan,
      hargaSupplier: toMoney(Number(b.hargaSupplier)),
      isActive: b.isActive,
      updatedAtLabel: formatTanggalID(b.updatedAt),
    }));

    return {
      id: s.id,
      namaPt: s.namaPt,
      pic: s.pic,
      kontak: s.kontak,
      alamat: s.alamat,
      jumlahBarangAktif: barangList.filter((b) => b.isActive).length,
      jumlahBarangTotal: barangList.length,
      barangList,
      createdAtLabel: formatTanggalID(s.createdAt),
      updatedAtLabel: formatTanggalID(s.updatedAt),
    };
  });
}

export async function getSupplierOptions(): Promise<SupplierOptionDTO[]> {
  const rows = await prisma.supplier.findMany({
    select: {
      id: true,
      namaPt: true,
      pic: true,
      kontak: true,
    },
    orderBy: { namaPt: "asc" },
  });
  return rows;
}

export type RiwayatHargaBahanDTO = {
  id: string;
  hargaLama: number;
  supplierIdLama: string | null;
  namaSupplierLama: string | null;
  tanggalPerubahanLabel: string;
  tanggalPerubahanWaktu: string;
  tanggalPerubahanISO: string;
};

export type BahanMurniMasterDTO = {
  id: string;
  kodeBahan: string;
  kodeBahanBersih: string;
  nama: string;
  satuan: string;
  hargaSupplier: number;
  supplierId: string | null;
  namaSupplier: string | null;
  isActive: boolean;
  dipakaiResepCount: number;
  dipakaiPenawaranCount: number;
  riwayatHargaCount: number;
  riwayatHarga: RiwayatHargaBahanDTO[];
  updatedAtLabel: string;
};

export type BahanMentahMasterDTO = BahanMurniMasterDTO;

export async function getBahanMurniMasterList(): Promise<
  BahanMurniMasterDTO[]
> {
  const rows = await prisma.bahanMurni.findMany({
    include: {
      supplier: {
        select: { id: true, namaPt: true },
      },
      riwayatHarga: {
        include: {
          supplierLama: {
            select: { id: true, namaPt: true },
          },
        },
        orderBy: { tanggalPerubahan: "desc" },
      },
      _count: {
        select: {
          komponenMixing: true,
          penawaranItem: true,
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { kodeBahan: "asc" }],
  });

  return rows.map((b) => {
    const riwayatHarga: RiwayatHargaBahanDTO[] = b.riwayatHarga.map((r) => ({
      id: r.id,
      hargaLama: toMoney(Number(r.hargaLama)),
      supplierIdLama: r.supplierIdLama,
      namaSupplierLama: r.supplierLama?.namaPt ?? null,
      tanggalPerubahanLabel: formatTanggalID(r.tanggalPerubahan),
      tanggalPerubahanWaktu: formatWaktuWIB(r.tanggalPerubahan),
      tanggalPerubahanISO: r.tanggalPerubahan.toISOString(),
    }));

    return {
      id: b.id,
      kodeBahan: b.kodeBahan,
      kodeBahanBersih: b.kodeBahan.replace(/_archived_\d+$/, ""),
      nama: b.nama,
      satuan: b.satuan,
      hargaSupplier: toMoney(Number(b.hargaSupplier)),
      supplierId: b.supplierId,
      namaSupplier: b.supplier?.namaPt ?? null,
      isActive: b.isActive,
      dipakaiResepCount: b._count.komponenMixing,
      dipakaiPenawaranCount: b._count.penawaranItem,
      riwayatHargaCount: riwayatHarga.length,
      riwayatHarga,
      updatedAtLabel: formatTanggalID(b.updatedAt),
    };
  });
}

export const getBahanMentahMasterList = getBahanMurniMasterList;

export type KomponenMixingDetailDTO = {
  id: string;
  bahanId: string;
  kodeBahan: string;
  namaBahan: string;
  satuanBahan: string;
  hargaSupplier: number;
  isBahanActive: boolean;
  takaran: number;
  subtotalBiaya: number;
};

export type ProdukMixingMasterDTO = {
  id: string;
  kodeProduk: string;
  kodeProdukBersih: string;
  namaProduk: string;
  targetVolume: number;
  satuanTarget: string;
  isActive: boolean;
  hasInactiveBahan: boolean;
  totalBiayaBatch: number;
  hppPerSatuan: number;
  dipakaiPenawaranCount: number;
  komponen: KomponenMixingDetailDTO[];
};

export async function getProdukMixingMasterList(): Promise<
  ProdukMixingMasterDTO[]
> {
  const rows = await prisma.produkMixing.findMany({
    include: {
      komponen: {
        include: {
          bahan: true,
        },
      },
      _count: {
        select: {
          penawaranItem: true,
        },
      },
    },
    orderBy: [{ isActive: "desc" }, { kodeProduk: "asc" }],
  });

  return rows.map((p) => {
    const komponen: KomponenMixingDetailDTO[] = p.komponen.map((k) => {
      const hargaSupplier = toMoney(Number(k.bahan.hargaSupplier));
      const subtotalBiaya = toMoney(k.takaran * hargaSupplier);
      return {
        id: k.id,
        bahanId: k.bahanId,
        kodeBahan: k.bahan.kodeBahan.replace(/_archived_\d+$/, ""),
        namaBahan: k.bahan.nama,
        satuanBahan: k.bahan.satuan,
        hargaSupplier,
        isBahanActive: k.bahan.isActive,
        takaran: k.takaran,
        subtotalBiaya,
      };
    });

    const totalBiayaBatch = toMoney(
      komponen.reduce((s, k) => s + k.subtotalBiaya, 0)
    );
    const hppPerSatuan = hitungHppProdukMixing(
      p.targetVolume,
      komponen.map((k) => ({
        takaran: k.takaran,
        hargaSupplier: k.hargaSupplier,
      }))
    );

    return {
      id: p.id,
      kodeProduk: p.kodeProduk,
      kodeProdukBersih: p.kodeProduk.replace(/_archived_\d+$/, ""),
      namaProduk: p.namaProduk,
      targetVolume: p.targetVolume,
      satuanTarget: p.satuanTarget,
      isActive: p.isActive,
      hasInactiveBahan: komponen.some((k) => !k.isBahanActive),
      totalBiayaBatch,
      hppPerSatuan,
      dipakaiPenawaranCount: p._count.penawaranItem,
      komponen,
    };
  });
}

// =====================================================================
//  PENGATURAN KATALOG HARGA RESMI (LOCK MARGIN & PPN DARI SUPER ADMIN)
// =====================================================================

export type PengaturanKatalogDTO = {
  globalMarginPersen: number;
  ppnPersen: number;
  updatedByNama: string | null;
  updatedAtLabel: string | null;
};

export async function getPengaturanKatalog(): Promise<PengaturanKatalogDTO> {
  const row = await prisma.pengaturanKatalog.findUnique({
    where: { id: "default" },
  });
  if (!row) {
    return {
      globalMarginPersen: 10,
      ppnPersen: 11,
      updatedByNama: null,
      updatedAtLabel: null,
    };
  }
  return {
    globalMarginPersen: Number(row.globalMarginPersen),
    ppnPersen: Number(row.ppnPersen),
    updatedByNama: row.updatedByNama ?? null,
    updatedAtLabel: formatWaktuWIB(row.updatedAt),
  };
}

// =====================================================================
//  QUERY KATALOG HARGA (PRICE LIST GENERATOR) — HANYA DATA AKTIF
// =====================================================================

export type KatalogHargaItemDTO = {
  id: string;
  kode: string;
  nama: string;
  kategori: "Produk Racikan" | "Bahan Murni";
  satuan: string;
  hppAsli: number;
};

/**
 * DTO Katalog Harga khusus Admin non-SuperAdmin:
 * Harga jual sudah dihitung di server dari pengaturan terkunci Super Admin.
 * HPP asli, % margin, dan % PPN TIDAK pernah dikirim ke browser Admin.
 */
export type KatalogHargaLockedItemDTO = {
  id: string;
  kode: string;
  nama: string;
  kategori: "Produk Racikan" | "Bahan Murni";
  satuan: string;
  hargaExclPpn: number;
  hargaInclPpn: number;
};

export async function getKatalogHargaItems(): Promise<KatalogHargaItemDTO[]> {
  // getKatalogPenawaran() HANYA menarik BahanMurni & ProdukMixing yang isActive === true
  const { produkList, bahanList } = await getKatalogPenawaran();

  return [
    ...produkList.map((p) => ({
      id: `PRODUK-${p.id}`,
      kode: p.kodeProduk,
      nama: p.namaProduk,
      kategori: "Produk Racikan" as const,
      satuan: p.satuanTarget,
      hppAsli: p.hppPerSatuan,
    })),
    ...bahanList.map((b) => ({
      id: `BAHAN-${b.id}`,
      kode: b.kodeBahan,
      nama: b.nama,
      kategori: "Bahan Murni" as const,
      satuan: b.satuan,
      hppAsli: b.hppPerSatuan,
    })),
  ];
}

export async function getKatalogHargaLockedItems(
  tambahanOngkirPerSatuan = 0
): Promise<KatalogHargaLockedItemDTO[]> {
  const [items, config] = await Promise.all([
    getKatalogHargaItems(),
    getPengaturanKatalog(),
  ]);
  const margin = Math.max(0, config.globalMarginPersen);
  const ppn = Math.max(0, config.ppnPersen);
  const ongkir = toMoney(Math.max(0, Number(tambahanOngkirPerSatuan) || 0));

  return items.map((it) => {
    const hargaExclPpn = toMoney(it.hppAsli * (1 + margin / 100) + ongkir);
    const hargaInclPpn = toMoney(hargaExclPpn * (1 + ppn / 100));
    return {
      id: it.id,
      kode: it.kode,
      nama: it.nama,
      kategori: it.kategori,
      satuan: it.satuan,
      hargaExclPpn,
      hargaInclPpn,
    };
  });
}

export async function getKatalogHargaLockedByCabang(
  cabangs: Array<{ id: string; tambahanOngkirPerSatuan?: number }>
): Promise<Record<string, KatalogHargaLockedItemDTO[]>> {
  const [items, config] = await Promise.all([
    getKatalogHargaItems(),
    getPengaturanKatalog(),
  ]);
  const margin = Math.max(0, config.globalMarginPersen);
  const ppn = Math.max(0, config.ppnPersen);

  const map: Record<string, KatalogHargaLockedItemDTO[]> = {};
  for (const c of cabangs) {
    const ongkir = toMoney(Math.max(0, Number(c.tambahanOngkirPerSatuan) || 0));
    map[c.id] = items.map((it) => {
      const hargaExclPpn = toMoney(it.hppAsli * (1 + margin / 100) + ongkir);
      const hargaInclPpn = toMoney(hargaExclPpn * (1 + ppn / 100));
      return {
        id: it.id,
        kode: it.kode,
        nama: it.nama,
        kategori: it.kategori,
        satuan: it.satuan,
        hargaExclPpn,
        hargaInclPpn,
      };
    });
  }
  return map;
}

export type RiwayatPerubahanPenawaranDTO = {
  id: string;
  sumber: "VERIFIKASI_NEGO" | "EDIT_MANUAL";
  nomorKunjungan: string | null;
  namaBarang: string;
  satuan: string;
  qty: number;
  hargaPdfSebelum: number;
  hargaPdfSesudah: number;
  hargaNonCrnSebelum: number;
  hargaNonCrnSesudah: number;
  crnSebelum: number;
  crnSesudah: number;
  markupPersenSebelum: number;
  markupPersenSesudah: number;
  diubahOlehNama: string;
  catatan: string | null;
  createdAtLabel: string;
};

export type KunjunganTerkaitSphDTO = {
  id: string;
  nomorKunjungan: string;
  salesNama: string;
  tanggalJadwal: string;
  status: string;
  hasilPenawaran: string | null;
  checkinAtLabel: string | null;
  verifikatorNama: string | null;
  verifiedAtLabel: string | null;
  catatanVerifikasi: string | null;
};

export type SuratPenawaranDetailDTO = SuratPenawaranListDTO & {
  riwayatPerubahan: RiwayatPerubahanPenawaranDTO[];
  kunjunganTerkait: KunjunganTerkaitSphDTO[];
};

export async function getSuratPenawaranDetail(
  id: string
): Promise<SuratPenawaranDetailDTO | null> {
  const [list, riwayatRows, kunjunganRows] = await Promise.all([
    getSuratPenawaranList(),
    prisma.riwayatPerubahanPenawaran.findMany({
      where: { penawaranId: id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.kunjunganSales.findMany({
      where: { penawaranId: id },
      include: {
        sales: { select: { nama: true } },
        verifikator: { select: { nama: true } },
        negoItems: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const base = list.find((r) => r.id === id);
  if (!base) return null;

  const ppnMult = base.pajakPersen > 0 ? 1 + base.pajakPersen / 100 : 1;

  const riwayatPerubahan: RiwayatPerubahanPenawaranDTO[] = riwayatRows.map(
    (h) => ({
      id: h.id,
      sumber:
        h.sumber === "VERIFIKASI_NEGO" ? "VERIFIKASI_NEGO" : "EDIT_MANUAL",
      nomorKunjungan: h.nomorKunjungan,
      namaBarang: h.namaBarang,
      satuan: h.satuan,
      qty: Number(h.qty),
      hargaPdfSebelum: toMoney(Number(h.hargaPdfSebelum)),
      hargaPdfSesudah: toMoney(Number(h.hargaPdfSesudah)),
      hargaNonCrnSebelum: toMoney(Number(h.hargaNonCrnSebelum)),
      hargaNonCrnSesudah: toMoney(Number(h.hargaNonCrnSesudah)),
      crnSebelum: toMoney(Number(h.crnSebelum)),
      crnSesudah: toMoney(Number(h.crnSesudah)),
      markupPersenSebelum: Number(h.markupPersenSebelum),
      markupPersenSesudah: Number(h.markupPersenSesudah),
      diubahOlehNama: h.diubahOlehNama,
      catatan: h.catatan,
      createdAtLabel: formatWaktuWIB(h.createdAt),
    })
  );

  // Fallback otomatis untuk negosiasi lama yang sudah disetujui sebelum tabel riwayat_perubahan_penawaran ada
  const existingNegoKeys = new Set(
    riwayatPerubahan
      .filter((h) => h.sumber === "VERIFIKASI_NEGO" && h.nomorKunjungan)
      .map((h) => `${h.nomorKunjungan}::${h.namaBarang.toLowerCase()}`)
  );

  for (const k of kunjunganRows) {
    if (k.status !== "NEGO_DISETUJUI") continue;
    for (const ni of k.negoItems) {
      if (ni.hargaDisetujuiSatuan === null) continue;
      const key = `${k.nomorKunjungan}::${ni.namaBarang.toLowerCase()}`;
      if (existingNegoKeys.has(key)) continue;

      const hargaPdfSebelum = toMoney(Number(ni.hargaAwalPerSatuan));
      const hargaPdfSesudah = toMoney(Number(ni.hargaDisetujuiSatuan));
      const crnSebelum = toMoney(Number(ni.crnAwalPerUnit ?? 0));
      const crnSesudah =
        ni.crnDisetujuiPerUnit !== null
          ? toMoney(Number(ni.crnDisetujuiPerUnit))
          : crnSebelum;
      riwayatPerubahan.push({
        id: `legacy-${ni.id}`,
        sumber: "VERIFIKASI_NEGO",
        nomorKunjungan: k.nomorKunjungan,
        namaBarang: ni.namaBarang,
        satuan: ni.satuan,
        qty: Number(ni.qty),
        hargaPdfSebelum,
        hargaPdfSesudah,
        hargaNonCrnSebelum: Math.max(
          0,
          toMoney(hargaPdfSebelum / ppnMult - crnSebelum)
        ),
        hargaNonCrnSesudah: Math.max(
          0,
          toMoney(hargaPdfSesudah / ppnMult - crnSesudah)
        ),
        crnSebelum,
        crnSesudah,
        markupPersenSebelum: 0,
        markupPersenSesudah: 0,
        diubahOlehNama: k.verifikator?.nama ?? "Super Admin",
        catatan: k.catatanVerifikasi,
        createdAtLabel: k.verifiedAt
          ? formatWaktuWIB(k.verifiedAt)
          : formatTanggalID(k.tanggalJadwal),
      });
    }
  }

  const kunjunganTerkait: KunjunganTerkaitSphDTO[] = kunjunganRows.map((k) => ({
    id: k.id,
    nomorKunjungan: k.nomorKunjungan,
    salesNama: k.sales.nama,
    tanggalJadwal: formatTanggalID(k.tanggalJadwal),
    status: k.status,
    hasilPenawaran: k.hasilPenawaran,
    checkinAtLabel: k.checkinAt ? formatWaktuWIB(k.checkinAt) : null,
    verifikatorNama: k.verifikator?.nama ?? null,
    verifiedAtLabel: k.verifiedAt ? formatWaktuWIB(k.verifiedAt) : null,
    catatanVerifikasi: k.catatanVerifikasi,
  }));

  return {
    ...base,
    riwayatPerubahan,
    kunjunganTerkait,
  };
}
