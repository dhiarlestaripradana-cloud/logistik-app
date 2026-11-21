import { requireAdmin } from "@/lib/auth-guard";
import {
  getBahanMurniMasterList,
  getProdukMixingMasterList,
} from "@/modules/penawaran/queries";
import { ProdukMixingManager } from "@/modules/penawaran/components/produk-mixing-manager";

export const dynamic = "force-dynamic";

export default async function MasterProdukMixingPage() {
  await requireAdmin();
  const [produkList, bahanList] = await Promise.all([
    getProdukMixingMasterList(),
    getBahanMurniMasterList(),
  ]);

  return (
    <div className="space-y-5">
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
