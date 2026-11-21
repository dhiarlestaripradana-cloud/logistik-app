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
  markupPersen: number;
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
};

export type SuratPenawaranListDTO = {
  id: string;
  nomorSurat: string;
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
  totalKemasanSemua: number;
  totalCrnSemua: number;
  estimasiLabaBersih: number;
  pajakPersen: number;
  nominalPajak: number;
  grandTotal: number;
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

  const rows = await prisma.suratPenawaran.findMany({
    where,
    include: {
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
  });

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
      const markupPersen = Number(it.markupPersen) || 0;
      const crnPerUnit = toMoney(Number(it.crnPerUnit));
      const biayaKemasanSatuan = toMoney(Number(it.biayaKemasan));
      const qtyKemasan = it.kemasanDariKita
        ? Math.max(1, Number(it.qtyKemasan ?? 1))
        : 0;

      const kalkulasi = hitungHargaJualItem({
        hppSnapshot,
        qty,
        markupPersen,
        crnPerUnit,
        kemasanDariKita: it.kemasanDariKita,
        biayaKemasan: biayaKemasanSatuan,
        qtyKemasan: qtyKemasan || 1,
      });

      const hargaJualFinal = toMoney(Number(it.hargaJualFinal));
      const hargaSatuanAkhir =
        qty > 0 ? toMoney(hargaJualFinal / qty) : kalkulasi.hargaSatuanMelebur;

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
        markupPersen,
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
      };
    });

    const subtotal = toMoney(
      items.reduce((sum, it) => sum + it.hargaJualFinal, 0)
    );
    const totalModalHpp = toMoney(
      items.reduce((sum, it) => sum + it.hppSnapshot * it.qty, 0)
    );
    const totalKemasanSemua = toMoney(
      items.reduce((sum, it) => sum + it.totalBiayaKemasan, 0)
    );
    const totalCrnSemua = toMoney(
      items.reduce((sum, it) => sum + it.totalCrn, 0)
    );
    const estimasiLabaBersih = toMoney(
      subtotal - (totalModalHpp + totalKemasanSemua + totalCrnSemua)
    );

    const nominalPajak = toMoney(subtotal * (r.pajakPersen / 100));
    const grandTotal = toMoney(subtotal + nominalPajak);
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
      totalKemasanSemua,
      totalCrnSemua,
      estimasiLabaBersih,
      pajakPersen: r.pajakPersen,
      nominalPajak,
      grandTotal,
    };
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
