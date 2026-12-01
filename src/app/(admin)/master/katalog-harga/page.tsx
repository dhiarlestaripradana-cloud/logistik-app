import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_KATALOG_PENAWARAN } from "@/components/module-tabs";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import {
  getKatalogHargaItems,
  getKatalogHargaLockedByCabang,
  getPengaturanKatalog,
} from "@/modules/penawaran/queries";
import { KatalogHargaView } from "@/modules/penawaran/components/katalog-harga-view";

export const dynamic = "force-dynamic";

export default async function KatalogHargaPage() {
  const ctx = await requirePagePermission("katalog_harga");
  const cabangs = await getCabangAktifOptions();

  if (ctx.isSuperAdmin) {
    const [items, config] = await Promise.all([
      getKatalogHargaItems(),
      getPengaturanKatalog(),
    ]);

    return (
      <div className="space-y-5">
        <ModuleTabs
          ctx={ctx}
          activeHref="/master/katalog-harga"
          tabs={TABS_KATALOG_PENAWARAN}
        />
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Master Katalog Harga (Price List Generator)
          </h1>
          <p className="text-xs text-slate-500">
            Atur Global Margin, PPN (%), serta Tambahan Ongkir (Rp/Satuan) untuk
            masing-masing cabang (Bekasi, Solo, dst.), simpan &amp; kunci untuk
            Admin Penawaran, lalu cetak PDF Dual Pricing.
          </p>
        </div>

        <KatalogHargaView
          mode="super_admin"
          items={items}
          initialConfig={config}
          cabangs={cabangs.map((c) => ({
            id: c.id,
            kode: c.kode,
            nama: c.nama,
            tambahanOngkirPerSatuan: c.tambahanOngkirPerSatuan ?? 0,
          }))}
        />
      </div>
    );
  }

  // Non-SuperAdmin: harga jual per cabang sudah dihitung penuh di server.
  // HPP asli, % margin, % PPN, dan nominal ongkir TIDAK pernah dikirim ke browser Admin.
  const allowedCabangs = ctx.cabangId
    ? cabangs.filter((c) => c.id === ctx.cabangId)
    : cabangs;
  const effectiveCabangs = allowedCabangs.length > 0 ? allowedCabangs : cabangs;
  const lockedItemsByCabang = await getKatalogHargaLockedByCabang(effectiveCabangs);

  return (
    <div className="space-y-5">
      <ModuleTabs
        ctx={ctx}
        activeHref="/master/katalog-harga"
        tabs={TABS_KATALOG_PENAWARAN}
      />
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Katalog Harga Produk (Price List)
        </h1>
        <p className="text-xs text-slate-500">
          Daftar harga resmi seluruh barang aktif (Excl. PPN &amp; Incl. PPN)
          per wilayah cabang, siap dicetak sebagai katalog PDF.
        </p>
      </div>

      <KatalogHargaView
        mode="locked_admin"
        cabangs={effectiveCabangs.map(({ id, kode, nama }) => ({
          id,
          kode,
          nama,
        }))}
        lockedItemsByCabang={lockedItemsByCabang}
      />
    </div>
  );
}
