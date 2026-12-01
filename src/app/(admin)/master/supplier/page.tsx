import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_CUSTOMER_SUPPLIER } from "@/components/module-tabs";
import { getSupplierMasterList } from "@/modules/penawaran/queries";
import { SupplierManager } from "@/modules/penawaran/components/supplier-manager";

export const dynamic = "force-dynamic";

export default async function MasterSupplierPage() {
  const ctx = await requirePagePermission("supplier");
  const rows = await getSupplierMasterList();

  return (
    <div className="space-y-5">
      <ModuleTabs
        ctx={ctx}
        activeHref="/master/supplier"
        tabs={TABS_CUSTOMER_SUPPLIER}
      />
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Master Supplier (Pemasok Bahan Kimia)
        </h1>
        <p className="text-xs text-slate-500">
          Kelola daftar PT pemasok bahan murni, informasi PIC &amp; kontak, serta lihat daftar barang yang disuplai oleh masing-masing vendor.
        </p>
      </div>

      <SupplierManager initialRows={rows} />
    </div>
  );
}
