import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requirePagePermission } from "@/lib/auth-guard";
import { formatDateInputWIB, todayDateWIB, toMoney } from "@/lib/utils/date";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import {
  getKatalogPenawaran,
  getPengaturanKatalog,
  getSuratPenawaranById,
} from "@/modules/penawaran/queries";
import { FormPenawaranBaru } from "@/modules/penawaran/components/form-penawaran-baru";

export const dynamic = "force-dynamic";

export default async function EditPenawaranPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("penawaran");
  const { id } = await params;

  const [katalog, penawaran, config, allCabangs] = await Promise.all([
    getKatalogPenawaran(),
    getSuratPenawaranById(id),
    getPengaturanKatalog(),
    getCabangAktifOptions(),
  ]);

  if (!penawaran) {
    notFound();
  }

  const isLockedPricing = !ctx.isSuperAdmin;

  // Cegah Admin non-SuperAdmin membuka form edit surat penawaran Nego Supplier
  if (isLockedPricing && !penawaran.namaSales) {
    const matchSupplier = katalog.supplierList.some(
      (s) => s.namaPt.toLowerCase() === penawaran.namaCustomer.toLowerCase()
    );
    const matchCustomer = katalog.customerList.some(
      (c) => c.nama.toLowerCase() === penawaran.namaCustomer.toLowerCase()
    );
    if (matchSupplier && !matchCustomer) {
      redirect("/penawaran");
    }
  }

  const lockedMargin = Math.max(0, config?.globalMarginPersen ?? 10);
  const lockedPpn = Math.max(0, config?.ppnPersen ?? 11);

  const effectiveCabangs =
    !ctx.isSuperAdmin && ctx.cabangId
      ? allCabangs.filter((c) => c.id === ctx.cabangId)
      : allCabangs;
  const cabangsToUse = effectiveCabangs.length > 0 ? effectiveCabangs : allCabangs;

  // Pastikan jika penawaran lama memakai barang yang sudah di-soft-delete, tetap ada di opsi
  const produkIdsSet = new Set(katalog.produkList.map((p) => p.id));
  const bahanIdsSet = new Set(katalog.bahanList.map((b) => b.id));

  const extraProduk = penawaran.items
    .filter((it) => it.produkId && !produkIdsSet.has(it.produkId))
    .map((it) => ({
      id: it.produkId!,
      kodeProduk: it.kodeBarang,
      namaProduk: it.namaBarang,
      targetVolume: 1,
      satuanTarget: it.satuan,
      hppPerSatuan: it.hppSnapshot,
      jumlahKomponen: 1,
    }));

  const extraBahan = penawaran.items
    .filter((it) => it.bahanMurniId && !bahanIdsSet.has(it.bahanMurniId))
    .map((it) => ({
      id: it.bahanMurniId!,
      kodeBahan: it.kodeBarang,
      nama: it.namaBarang,
      satuan: it.satuan,
      hppPerSatuan: it.hppSnapshot,
    }));

  const rawProdukList = [...katalog.produkList, ...extraProduk];
  const rawBahanList = [...katalog.bahanList, ...extraBahan];

  const activeCabang =
    cabangsToUse.find((c) => c.id === penawaran.cabangHargaId) ?? cabangsToUse[0];
  const activeOngkir = toMoney(
    Math.max(0, Number(activeCabang?.tambahanOngkirPerSatuan ?? 0))
  );

  let hargaKatalogByCabang: Record<string, Record<string, number>> | undefined;
  if (isLockedPricing) {
    hargaKatalogByCabang = {};
    for (const c of cabangsToUse) {
      const ongkir = toMoney(Math.max(0, Number(c.tambahanOngkirPerSatuan ?? 0)));
      const map: Record<string, number> = {};
      for (const p of rawProdukList) {
        map[`PRODUK:${p.id}`] = toMoney(
          p.hppPerSatuan * (1 + lockedMargin / 100) + ongkir
        );
      }
      for (const b of rawBahanList) {
        map[`BAHAN:${b.id}`] = toMoney(
          b.hppPerSatuan * (1 + lockedMargin / 100) + ongkir
        );
      }
      hargaKatalogByCabang[c.id] = map;
    }
  }

  const produkList = isLockedPricing
    ? rawProdukList.map((p) => ({
        ...p,
        hppPerSatuan: toMoney(
          p.hppPerSatuan * (1 + lockedMargin / 100) + activeOngkir
        ),
      }))
    : rawProdukList;

  const bahanList = isLockedPricing
    ? rawBahanList.map((b) => ({
        ...b,
        hppPerSatuan: toMoney(
          b.hppPerSatuan * (1 + lockedMargin / 100) + activeOngkir
        ),
        supplierId: null,
        namaSupplier: null,
      }))
    : rawBahanList;

  const cabangsProp = isLockedPricing
    ? cabangsToUse.map(({ id, kode, nama }) => ({ id, kode, nama }))
    : cabangsToUse.map((c) => ({
        id: c.id,
        kode: c.kode,
        nama: c.nama,
        tambahanOngkirPerSatuan: c.tambahanOngkirPerSatuan ?? 0,
      }));

  // Sanitize initialData untuk non-SuperAdmin: sembunyikan HPP asli & % margin,
  // namun PERTAHANKAN harga dasar aktual yang tersimpan pada SPH ini (tidak ditimpa Global Margin Katalog!)
  const initialDataSafe = isLockedPricing
    ? {
        ...penawaran,
        totalModalHpp: 0,
        totalModalHppTerbaru: 0,
        totalOngkirSemua: 0,
        estimasiLabaBersih: 0,
        estimasiLabaAktual: 0,
        hasKenaikanHpp: false,
        isRugiAktual: false,
        pajakPersen: penawaran.pajakPersen > 0 ? 1 : 0,
        items: penawaran.items.map((it) => {
          const hargaDasarAsli =
            it.qty > 0
              ? Number(
                  (
                    (it.hargaJualFinal - it.totalBiayaKemasan - it.totalCrn) /
                    it.qty
                  ).toFixed(6)
                )
              : toMoney(
                  it.hppSnapshot * (1 + it.markupPersen / 100) +
                    it.ongkirPerSatuan
                );
          return {
            ...it,
            hppSnapshot: hargaDasarAsli,
            hppTerbaru: 0,
            selisihHpp: 0,
            markupPersen: 0,
            ongkirPerSatuan: 0,
            totalOngkir: 0,
            marginAktualTotal: 0,
          };
        }),
      }
    : penawaran;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/penawaran"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            aria-label="Kembali ke daftar penawaran"
          >
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Edit Surat Penawaran ({penawaran.nomorSurat})
            </h1>
            <p className="text-xs text-slate-500">
              Ubah Status (DRAFT / DEAL), Nama Sales, PIC Customer, maupun rincian barang penawaran.
            </p>
          </div>
        </div>
      </div>

      <FormPenawaranBaru
        produkList={produkList}
        bahanList={bahanList}
        customerList={katalog.customerList}
        supplierList={isLockedPricing ? [] : katalog.supplierList}
        cabangs={cabangsProp}
        hargaKatalogByCabang={hargaKatalogByCabang}
        defaultTanggal={formatDateInputWIB(todayDateWIB())}
        initialData={initialDataSafe}
        isLockedPricing={isLockedPricing}
        defaultMarkupPersen={lockedMargin}
        lockedPpnPersen={
          isLockedPricing
            ? penawaran.pajakPersen > 0
              ? penawaran.pajakPersen
              : lockedPpn
            : undefined
        }
      />
    </div>
  );
}
