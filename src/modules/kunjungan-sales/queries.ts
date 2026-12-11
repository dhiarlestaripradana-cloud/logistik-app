import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  formatDateInputWIB,
  formatTanggalID,
  formatWaktuWIB,
  parseDateOnlyUTC,
  toMoney,
} from "@/lib/utils/date";
import { getLiveHppMaps } from "@/modules/penawaran/queries";

export type TrialItemDTO = {
  id: string;
  namaBarang: string;
  satuan: string;
  qty: number;
};

export type NegoItemDTO = {
  id: string;
  penawaranItemId: string;
  namaBarang: string;
  satuan: string;
  qty: number;
  hargaAwalPerSatuan: number;
  hargaNegoPerSatuan: number;
  hargaDisetujuiSatuan: number | null;
  hargaJualNonCrnAwal: number;
  hargaJualNonCrnAcc: number | null;
  // Khusus Super Admin (0 untuk Sales / non-SuperAdmin untuk HPP & Margin)
  hppSnapshot: number;
  hppTerbaru: number;
  ongkirPerSatuan: number;
  crnPerUnit: number;
  crnAwalPerUnit: number;
  crnDisetujuiPerUnit: number | null;
  markupPersenAwal: number;
  biayaKemasanPerUnit: number;
  marginJikaNegoSatuan: number;
  marginJikaNegoTotal: number;
  isRugiJikaNego: boolean;
};

export type KunjunganSalesDTO = {
  id: string;
  nomorKunjungan: string;
  salesId: string;
  salesNama: string;
  customerId: string;
  customerNama: string;
  customerWilayah: string;
  customerAlamat: string | null;
  sumber: "KANTOR" | "DADAKAN";
  kategori: "VISIT" | "TRIAL" | "PENAWARAN";
  tanggalJadwal: string;
  tanggalJadwalISO: string;
  catatanJadwal: string | null;
  status:
    | "TERJADWAL"
    | "SELESAI"
    | "MENUNGGU_VERIFIKASI_NEGO"
    | "NEGO_DISETUJUI"
    | "NEGO_DITOLAK"
    | "MENUNGGU_VERIFIKASI_BATAL"
    | "MENUNGGU_VERIFIKASI_CUSTOMER"
    | "DIBATALKAN";
  checkinAtLabel: string | null;
  latitude: number | null;
  longitude: number | null;
  akurasiMeter: number | null;
  fotoLokasiUrl: string | null;
  keteranganHasil: string | null;
  fotoHasilTrialUrl: string | null;
  penawaranId: string | null;
  nomorPenawaran: string | null;
  statusPenawaran: string | null;
  pajakPersenPenawaran: number;
  hasilPenawaran: "LANGSUNG_ACC" | "ADA_NEGO" | null;
  catatanNego: string | null;
  fotoPenawaranUrl: string | null;
  alasanBatal: string | null;
  fotoBuktiBatalUrl: string | null;
  diajukanBatalAtLabel: string | null;
  verifikatorNama: string | null;
  verifiedAtLabel: string | null;
  catatanVerifikasi: string | null;
  dibuatOlehNama: string;
  trialItems: TrialItemDTO[];
  negoItems: NegoItemDTO[];
  penawaranItems: Array<{
    id: string;
    namaBarang: string;
    satuan: string;
    qty: number;
    hargaSatuanAkhir: number;
    hargaJualFinal: number;
  }>;
};

export type FilterKunjunganSales = {
  dari?: string;
  sampai?: string;
  salesId?: string;
  kategori?: string;
  status?: string;
};

function toBuktiUrl(url: string | null): string | null {
  if (!url) return null;
  const nama = url.replace(/^\/uploads\//, "");
  return `/api/bukti/${nama}`;
}

export async function getKunjunganSalesList(
  filter?: FilterKunjunganSales,
  includeInternalHpp = true
): Promise<KunjunganSalesDTO[]> {
  const where: Prisma.KunjunganSalesWhereInput = {};
  if (filter?.salesId) where.salesId = filter.salesId;
  if (
    filter?.kategori &&
    ["VISIT", "TRIAL", "PENAWARAN"].includes(filter.kategori)
  ) {
    where.kategori = filter.kategori as "VISIT" | "TRIAL" | "PENAWARAN";
  }
  if (filter?.status) {
    where.status = filter.status as KunjunganSalesDTO["status"];
  }
  if (filter?.dari || filter?.sampai) {
    where.tanggalJadwal = {
      ...(filter.dari ? { gte: parseDateOnlyUTC(filter.dari) } : {}),
      ...(filter.sampai ? { lte: parseDateOnlyUTC(filter.sampai) } : {}),
    };
  }

  const [rows, liveMaps] = await Promise.all([
    prisma.kunjunganSales.findMany({
      where,
      include: {
        sales: { select: { id: true, nama: true } },
        pembuat: { select: { nama: true } },
        verifikator: { select: { nama: true } },
        customer: { select: { id: true, nama: true, wilayah: true, alamat: true } },
        penawaran: {
          include: {
            items: {
              include: {
                produk: { select: { namaProduk: true, satuanTarget: true } },
                bahanMurni: { select: { nama: true, satuan: true } },
              },
            },
          },
        },
        trialItems: true,
        negoItems: {
          include: {
            penawaranItem: {
              select: {
                produkId: true,
                bahanMurniId: true,
                hppSnapshot: true,
                markupPersen: true,
                ongkirPerSatuan: true,
                crnPerUnit: true,
                kemasanDariKita: true,
                biayaKemasan: true,
                qtyKemasan: true,
                qty: true,
              },
            },
          },
        },
      },
      orderBy: [{ tanggalJadwal: "desc" }, { createdAt: "desc" }],
    }),
    includeInternalHpp ? getLiveHppMaps() : Promise.resolve(null),
  ]);

  return rows.map((r) => {
    const ppnRate = Number(r.penawaran?.pajakPersen ?? 0);
    const ppnMult = ppnRate > 0 ? 1 + ppnRate / 100 : 1;
    const penawaranItems = (r.penawaran?.items ?? []).map((it) => {
      const namaAsli =
        it.produk?.namaProduk ?? it.bahanMurni?.nama ?? "Barang";
      const namaBarang =
        it.namaAlias && it.namaAlias.trim() !== ""
          ? it.namaAlias.trim()
          : namaAsli;
      const satuan =
        it.produk?.satuanTarget ?? it.bahanMurni?.satuan ?? "Satuan";
      const qty = Number(it.qty) || 0;
      // Harga yang dilihat Sales & Customer selalu sinkron dengan PDF (Include PPN jika pajakPersen > 0)
      const hargaJualFinal = toMoney(Number(it.hargaJualFinal) * ppnMult);
      const hargaSatuanAkhir = qty > 0 ? toMoney(hargaJualFinal / qty) : 0;
      return {
        id: it.id,
        namaBarang,
        satuan,
        qty,
        hargaSatuanAkhir,
        hargaJualFinal,
      };
    });

    const negoItems: NegoItemDTO[] = r.negoItems.map((ni) => {
      const pi = ni.penawaranItem;
      const qty = Number(ni.qty) || 0;
      const hargaAwalPerSatuan = toMoney(Number(ni.hargaAwalPerSatuan));
      const hargaNegoPerSatuan = toMoney(Number(ni.hargaNegoPerSatuan));
      const hargaDisetujuiSatuan =
        ni.hargaDisetujuiSatuan !== null
          ? toMoney(Number(ni.hargaDisetujuiSatuan))
          : null;

      const crnPerUnit = toMoney(Number(pi.crnPerUnit ?? 0));
      const crnAwalRaw = Number(ni.crnAwalPerUnit ?? 0);
      const crnAwalPerUnit =
        crnAwalRaw > 0 || ni.crnDisetujuiPerUnit !== null
          ? toMoney(crnAwalRaw)
          : crnPerUnit;
      const crnDisetujuiPerUnit =
        ni.crnDisetujuiPerUnit !== null
          ? toMoney(Number(ni.crnDisetujuiPerUnit))
          : null;
      const hargaJualNonCrnAwal = Math.max(
        0,
        toMoney(hargaAwalPerSatuan / ppnMult - crnAwalPerUnit)
      );
      const crnEffAcc = crnDisetujuiPerUnit ?? crnPerUnit;
      const hargaJualNonCrnAcc =
        hargaDisetujuiSatuan !== null
          ? Math.max(0, toMoney(hargaDisetujuiSatuan / ppnMult - crnEffAcc))
          : null;

      if (!includeInternalHpp || !liveMaps) {
        return {
          id: ni.id,
          penawaranItemId: ni.penawaranItemId,
          namaBarang: ni.namaBarang,
          satuan: ni.satuan,
          qty,
          hargaAwalPerSatuan,
          hargaNegoPerSatuan,
          hargaDisetujuiSatuan,
          hargaJualNonCrnAwal,
          hargaJualNonCrnAcc,
          hppSnapshot: 0,
          hppTerbaru: 0,
          ongkirPerSatuan: 0,
          crnPerUnit,
          crnAwalPerUnit,
          crnDisetujuiPerUnit,
          markupPersenAwal: 0,
          biayaKemasanPerUnit: 0,
          marginJikaNegoSatuan: 0,
          marginJikaNegoTotal: 0,
          isRugiJikaNego: false,
        };
      }

      const hppSnapshot = toMoney(Number(pi.hppSnapshot));
      const hppTerbaru = pi.produkId
        ? (liveMaps.produkHppMap.get(pi.produkId) ?? hppSnapshot)
        : pi.bahanMurniId
          ? (liveMaps.bahanHppMap.get(pi.bahanMurniId) ?? hppSnapshot)
          : hppSnapshot;
      const ongkirPerSatuan = toMoney(Number(pi.ongkirPerSatuan ?? 0));
      const markupPersenAwal = Number(pi.markupPersen ?? 0);
      const totalKemasan = pi.kemasanDariKita
        ? toMoney(Number(pi.biayaKemasan ?? 0) * Math.max(1, Number(pi.qtyKemasan ?? 1)))
        : 0;
      const biayaKemasanPerUnit = qty > 0 ? toMoney(totalKemasan / qty) : 0;

      const biayaModalPerUnit = toMoney(
        hppTerbaru + ongkirPerSatuan + crnPerUnit + biayaKemasanPerUnit
      );
      // Jika SPH Include PPN, keluarkan PPN terlebih dahulu agar margin bersih Super Admin akurat
      const hargaNegoExclPpn =
        ppnRate > 0 ? hargaNegoPerSatuan / ppnMult : hargaNegoPerSatuan;
      const marginJikaNegoSatuan = toMoney(hargaNegoExclPpn - biayaModalPerUnit);
      const marginJikaNegoTotal = toMoney(marginJikaNegoSatuan * qty);

      return {
        id: ni.id,
        penawaranItemId: ni.penawaranItemId,
        namaBarang: ni.namaBarang,
        satuan: ni.satuan,
        qty,
        hargaAwalPerSatuan,
        hargaNegoPerSatuan,
        hargaDisetujuiSatuan,
        hargaJualNonCrnAwal,
        hargaJualNonCrnAcc,
        hppSnapshot,
        hppTerbaru,
        ongkirPerSatuan,
        crnPerUnit,
        crnAwalPerUnit,
        crnDisetujuiPerUnit,
        markupPersenAwal,
        biayaKemasanPerUnit,
        marginJikaNegoSatuan,
        marginJikaNegoTotal,
        isRugiJikaNego: marginJikaNegoSatuan <= 0,
      };
    });

    return {
      id: r.id,
      nomorKunjungan: r.nomorKunjungan,
      salesId: r.salesId,
      salesNama: r.sales.nama,
      customerId: r.customerId,
      customerNama: r.customer.nama,
      customerWilayah: r.customer.wilayah,
      customerAlamat: r.customer.alamat,
      sumber: r.sumber,
      kategori: r.kategori,
      tanggalJadwal: formatTanggalID(r.tanggalJadwal),
      tanggalJadwalISO: formatDateInputWIB(r.tanggalJadwal),
      catatanJadwal: r.catatanJadwal,
      status: r.status,
      checkinAtLabel: r.checkinAt ? formatWaktuWIB(r.checkinAt) : null,
      latitude: r.latitude,
      longitude: r.longitude,
      akurasiMeter: r.akurasiMeter,
      fotoLokasiUrl: toBuktiUrl(r.fotoLokasiUrl),
      keteranganHasil: r.keteranganHasil,
      fotoHasilTrialUrl: toBuktiUrl(r.fotoHasilTrialUrl),
      penawaranId: r.penawaranId,
      nomorPenawaran: r.penawaran?.nomorSurat ?? null,
      statusPenawaran: r.penawaran?.status ?? null,
      pajakPersenPenawaran: includeInternalHpp ? ppnRate : ppnRate > 0 ? 1 : 0,
      hasilPenawaran: r.hasilPenawaran,
      catatanNego: r.catatanNego,
      fotoPenawaranUrl: toBuktiUrl(r.fotoPenawaranUrl),
      alasanBatal: r.alasanBatal,
      fotoBuktiBatalUrl: toBuktiUrl(r.fotoBuktiBatalUrl),
      diajukanBatalAtLabel: r.diajukanBatalAt
        ? formatWaktuWIB(r.diajukanBatalAt)
        : null,
      verifikatorNama: r.verifikator?.nama ?? null,
      verifiedAtLabel: r.verifiedAt ? formatWaktuWIB(r.verifiedAt) : null,
      catatanVerifikasi: r.catatanVerifikasi,
      dibuatOlehNama: r.pembuat.nama,
      trialItems: r.trialItems.map((t) => ({
        id: t.id,
        namaBarang: t.namaBarang,
        satuan: t.satuan,
        qty: Number(t.qty),
      })),
      negoItems,
      penawaranItems,
    };
  });
}

export async function getKunjunganForSalesMobile(salesId: string) {
  const all = await getKunjunganSalesList({ salesId }, false);
  const isJadwalAktif = (s: KunjunganSalesDTO["status"]) =>
    s === "TERJADWAL" || s === "MENUNGGU_VERIFIKASI_CUSTOMER";
  const jadwalAktif = all
    .filter((k) => isJadwalAktif(k.status))
    .sort((a, b) => a.tanggalJadwalISO.localeCompare(b.tanggalJadwalISO));
  const riwayat = all.filter((k) => !isJadwalAktif(k.status));
  return { jadwalAktif, riwayat };
}

export async function getKunjunganDetailForSales(
  kunjunganId: string,
  salesId: string
): Promise<KunjunganSalesDTO | null> {
  const list = await getKunjunganSalesList({ salesId }, false);
  return list.find((k) => k.id === kunjunganId) ?? null;
}

export async function getKunjunganSalesById(
  kunjunganId: string,
  includeInternalHpp = true
): Promise<KunjunganSalesDTO | null> {
  const list = await getKunjunganSalesList(undefined, includeInternalHpp);
  return list.find((k) => k.id === kunjunganId) ?? null;
}

export type OpsiCustomerSalesDTO = {
  id: string;
  kodeCustomer: string;
  nama: string;
  wilayah: string;
  alamat: string | null;
};

export type OpsiPenawaranCustomerDTO = {
  id: string;
  nomorSurat: string;
  namaCustomer: string;
  tanggal: string;
  status: string;
  jumlahItem: number;
  grandTotal: number;
};

export type OpsiBarangTrialDTO = {
  key: string; // "PRODUK:<id>" | "BAHAN:<id>"
  kode: string;
  nama: string;
  satuan: string;
};

/**
 * Opsi master untuk penjadwalan & kunjungan Sales (bersih tanpa HPP/margin/kategori):
 * - Daftar Customer aktif
 * - Daftar Surat Penawaran aktif (untuk auto-dropdown SPH per customer)
 * - Daftar Barang aktif gabungan (untuk barang dibawa saat Trial)
 */
export async function getOpsiKunjunganSales(): Promise<{
  customers: OpsiCustomerSalesDTO[];
  penawaranList: OpsiPenawaranCustomerDTO[];
  barangTrialList: OpsiBarangTrialDTO[];
}> {
  const [customers, penawaranRows, produkRows, bahanRows] = await Promise.all([
    prisma.customer.findMany({
      where: { isActive: true, statusVerifikasi: "DISETUJUI" },
      select: {
        id: true,
        kodeCustomer: true,
        nama: true,
        wilayah: true,
        alamat: true,
      },
      orderBy: { nama: "asc" },
    }),
    prisma.suratPenawaran.findMany({
      where: {
        status: "DRAFT",
        kunjunganSales: {
          none: {
            status: {
              in: [
                "TERJADWAL",
                "MENUNGGU_VERIFIKASI_NEGO",
                "MENUNGGU_VERIFIKASI_BATAL",
              ],
            },
          },
        },
      },
      include: {
        items: { select: { hargaJualFinal: true } },
      },
      orderBy: [{ tanggal: "desc" }, { createdAt: "desc" }],
    }),
    prisma.produkMixing.findMany({
      where: { isActive: true },
      select: { id: true, kodeProduk: true, namaProduk: true, satuanTarget: true },
      orderBy: { namaProduk: "asc" },
    }),
    prisma.bahanMurni.findMany({
      where: { isActive: true },
      select: { id: true, kodeBahan: true, nama: true, satuan: true },
      orderBy: { nama: "asc" },
    }),
  ]);

  const penawaranList: OpsiPenawaranCustomerDTO[] = penawaranRows.map((p) => {
    const ppnRate = Number(p.pajakPersen ?? 0);
    const ppnMult = ppnRate > 0 ? 1 + ppnRate / 100 : 1;
    const grandTotal = toMoney(
      p.items.reduce(
        (s, it) => s + toMoney(Number(it.hargaJualFinal) * ppnMult),
        0
      )
    );
    return {
      id: p.id,
      nomorSurat: p.nomorSurat,
      namaCustomer: p.namaCustomer,
      tanggal: formatTanggalID(p.tanggal),
      status: p.status,
      jumlahItem: p.items.length,
      grandTotal,
    };
  });

  const barangTrialList: OpsiBarangTrialDTO[] = [
    ...produkRows.map((p) => ({
      key: `PRODUK:${p.id}`,
      kode: p.kodeProduk,
      nama: p.namaProduk,
      satuan: p.satuanTarget,
    })),
    ...bahanRows.map((b) => ({
      key: `BAHAN:${b.id}`,
      kode: b.kodeBahan,
      nama: b.nama,
      satuan: b.satuan,
    })),
  ].sort((a, b) => a.nama.localeCompare(b.nama));

  return { customers, penawaranList, barangTrialList };
}
