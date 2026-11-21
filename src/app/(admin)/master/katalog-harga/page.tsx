import { requireAdmin } from "@/lib/auth-guard";
import { getKatalogHargaItems } from "@/modules/penawaran/queries";
import { KatalogHargaView } from "@/modules/penawaran/components/katalog-harga-view";

export const dynamic = "force-dynamic";

export default async function KatalogHargaPage() {
  await requireAdmin();
  const items = await getKatalogHargaItems();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Master Katalog Harga (Price List Generator)
        </h1>
        <p className="text-xs text-slate-500">
          Simulasikan daftar harga jual seluruh Produk Racikan &amp; Bahan Murni aktif dengan Global Margin serta PPN (%) dinamis, lalu cetak PDF Dual Pricing (Excl. vs Incl. PPN).
        </p>
      </div>

      <KatalogHargaView items={items} />
    </div>
  );
}
