import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requirePagePermission } from "@/lib/auth-guard";
import { formatDateInputWIB, todayDateWIB, toMoney } from "@/lib/utils/date";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import { getSalesAktifOptions } from "@/modules/sales-user/queries";
import {
  getKatalogPenawaran,
  getPengaturanKatalog,
} from "@/modules/penawaran/queries";
import { FormPenawaranBaru } from "@/modules/penawaran/components/form-penawaran-baru";

export const dynamic = "force-dynamic";

export default async function BuatPenawaranBaruPage({
  searchParams,
}: {
  searchParams: Promise<{
    customer?: string;
    barang?: string;
    cabangHargaId?: string;
  }>;
}) {
  const ctx = await requirePagePermission("penawaran");
  const sp = await searchParams;
  const [katalog, config, allCabangs, salesOptions] = await Promise.all([
    getKatalogPenawaran(),
    getPengaturanKatalog(),
    getCabangAktifOptions(),
    getSalesAktifOptions(),
  ]);
  const defaultTanggal = formatDateInputWIB(todayDateWIB());

  const prefillCustomer = sp.customer?.trim()
    ? katalog.customerList.find(
        (c) => c.nama.trim().toLowerCase() === sp.customer!.trim().toLowerCase()
      ) ?? null
    : null;
  const prefillBarang = sp.barang?.trim() || undefined;
  const prefillCabangId = sp.cabangHargaId?.trim() || undefined;

  const isLockedPricing = !ctx.isSuperAdmin;
  const lockedMargin = Math.max(0, config?.globalMarginPersen ?? 10);
  const lockedPpn = Math.max(0, config?.ppnPersen ?? 11);

  const effectiveCabangs =
    !ctx.isSuperAdmin && ctx.cabangId
      ? allCabangs.filter((c) => c.id === ctx.cabangId)
      : allCabangs;
  const cabangsToUse = effectiveCabangs.length > 0 ? effectiveCabangs : allCabangs;
  const defaultCabang = cabangsToUse[0];
  const defaultOngkir = toMoney(
    Math.max(0, Number(defaultCabang?.tambahanOngkirPerSatuan ?? 0))
  );

  // Untuk Admin non-SuperAdmin: hitung map harga katalog per cabang di server
  // agar HPP asli, % margin, nominal ongkir, & supplier tidak pernah dikirim ke browser.
  let hargaKatalogByCabang: Record<string, Record<string, number>> | undefined;
  if (isLockedPricing) {
    hargaKatalogByCabang = {};
    for (const c of cabangsToUse) {
      const ongkir = toMoney(Math.max(0, Number(c.tambahanOngkirPerSatuan ?? 0)));
      const map: Record<string, number> = {};
      for (const p of katalog.produkList) {
        map[`PRODUK:${p.id}`] = toMoney(
          p.hppPerSatuan * (1 + lockedMargin / 100) + ongkir
        );
      }
      for (const b of katalog.bahanList) {
        map[`BAHAN:${b.id}`] = toMoney(
          b.hppPerSatuan * (1 + lockedMargin / 100) + ongkir
        );
      }
      hargaKatalogByCabang[c.id] = map;
    }
  }

  const produkList = isLockedPricing
    ? katalog.produkList.map((p) => ({
        ...p,
        hppPerSatuan: toMoney(
          p.hppPerSatuan * (1 + lockedMargin / 100) + defaultOngkir
        ),
      }))
    : katalog.produkList;

  const bahanList = isLockedPricing
    ? katalog.bahanList.map((b) => ({
        ...b,
        hppPerSatuan: toMoney(
          b.hppPerSatuan * (1 + lockedMargin / 100) + defaultOngkir
        ),
        supplierId: null,
        namaSupplier: null,
      }))
    : katalog.bahanList;

  const cabangsProp = isLockedPricing
    ? cabangsToUse.map(({ id, kode, nama }) => ({ id, kode, nama }))
    : cabangsToUse.map((c) => ({
        id: c.id,
        kode: c.kode,
        nama: c.nama,
        tambahanOngkirPerSatuan: c.tambahanOngkirPerSatuan ?? 0,
      }));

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
              Buat Surat Penawaran Baru
            </h1>
            <p className="text-xs text-slate-500">
              {ctx.isSuperAdmin
                ? "B2B Trading Bahan Murni & Produk Racikan Kimia (Terisolasi dari Buku Kas)"
                : "Buat surat penawaran harga resmi untuk customer (Terisolasi dari Buku Kas)"}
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
        salesOptions={salesOptions}
        defaultTanggal={defaultTanggal}
        prefill={
          prefillCustomer || prefillBarang || prefillCabangId
            ? {
                namaCustomer: prefillCustomer?.nama ?? sp.customer?.trim(),
                picCustomer: prefillCustomer?.pic ?? "",
                namaSales: prefillCustomer?.sales ?? "",
                cabangHargaId: prefillCabangId,
                produkId: prefillBarang?.startsWith("PRODUK:")
                  ? prefillBarang.slice("PRODUK:".length)
                  : undefined,
                bahanMurniId: prefillBarang?.startsWith("BAHAN:")
                  ? prefillBarang.slice("BAHAN:".length)
                  : undefined,
              }
            : undefined
        }
        isLockedPricing={isLockedPricing}
        defaultMarkupPersen={lockedMargin}
        lockedPpnPersen={isLockedPricing ? lockedPpn : undefined}
      />
    </div>
  );
}
