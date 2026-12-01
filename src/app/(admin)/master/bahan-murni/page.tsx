import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_BAHAN_MIXING } from "@/components/module-tabs";
import {
  getBahanMurniMasterList,
  getSupplierOptions,
} from "@/modules/penawaran/queries";
import { BahanMurniManager } from "@/modules/penawaran/components/bahan-murni-manager";

export const dynamic = "force-dynamic";

export default async function MasterBahanMurniPage() {
  const ctx = await requirePagePermission("bahan_murni");
  const [rows, suppliers] = await Promise.all([
    getBahanMurniMasterList(),
    getSupplierOptions(),
  ]);

  return (
    <div className="space-y-5">
      <ModuleTabs
        ctx={ctx}
        activeHref="/master/bahan-murni"
        tabs={TABS_BAHAN_MIXING}
      />
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Katalog Bahan Murni &amp; Riwayat Harga (Price Ledger)
        </h1>
        <p className="text-xs text-slate-500">
          Kelola daftar bahan kimia murni, relasi PT Supplier, harga modal terkini, serta lacak histori perubahan harga &amp; pemasok secara otomatis.
        </p>
      </div>

      <BahanMurniManager initialRows={rows} suppliers={suppliers} />
    </div>
  );
}
