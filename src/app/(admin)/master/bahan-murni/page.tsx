import { requireAdmin } from "@/lib/auth-guard";
import {
  getBahanMurniMasterList,
  getSupplierOptions,
} from "@/modules/penawaran/queries";
import { BahanMurniManager } from "@/modules/penawaran/components/bahan-murni-manager";

export const dynamic = "force-dynamic";

export default async function MasterBahanMurniPage() {
  await requireAdmin();
  const [rows, suppliers] = await Promise.all([
    getBahanMurniMasterList(),
    getSupplierOptions(),
  ]);

  return (
    <div className="space-y-5">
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
