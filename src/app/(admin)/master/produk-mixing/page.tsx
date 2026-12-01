import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_BAHAN_MIXING } from "@/components/module-tabs";
import {
  getBahanMurniMasterList,
  getProdukMixingMasterList,
} from "@/modules/penawaran/queries";
import { ProdukMixingManager } from "@/modules/penawaran/components/produk-mixing-manager";

export const dynamic = "force-dynamic";

export default async function MasterProdukMixingPage() {
  const ctx = await requirePagePermission("produk_mixing");
  const [produkList, bahanList] = await Promise.all([
    getProdukMixingMasterList(),
    getBahanMurniMasterList(),
  ]);

  return (
    <div className="space-y-5">
      <ModuleTabs
        ctx={ctx}
        activeHref="/master/produk-mixing"
        tabs={TABS_BAHAN_MIXING}
      />
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Dapur Resep Mixing (Kalkulator HPP Racikan)
        </h1>
        <p className="text-xs text-slate-500">
          Susun komposisi bahan murni untuk menghitung otomatis HPP modal per satuan hasil racikan.
        </p>
      </div>

      <ProdukMixingManager
        initialProdukList={produkList}
        bahanList={bahanList}
      />
    </div>
  );
}
