import { requirePageSuperAdmin } from "@/lib/auth-guard";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import { getDriverList } from "@/modules/driver/queries";
import { getAdminUserList } from "@/modules/admin-user/queries";
import { getSalesList } from "@/modules/sales-user/queries";
import { AkunTabs } from "@/modules/admin-user/components/akun-tabs";

export const dynamic = "force-dynamic";

export default async function KelolaAkunPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePageSuperAdmin();
  const sp = await searchParams;
  const initialTab =
    sp.tab === "driver" ? "driver" : sp.tab === "sales" ? "sales" : "admin";

  const [admins, drivers, salesList, cabangs] = await Promise.all([
    getAdminUserList(),
    getDriverList(),
    getSalesList(),
    getCabangAktifOptions(),
  ]);

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">Kelola Akun</h1>
      <p className="text-sm text-slate-500">
        Pusat pengelolaan akun Admin (multi-role &amp; multi-cabang), Driver, serta Sales lapangan.
      </p>
      <div className="pt-4">
        <AkunTabs
          initialTab={initialTab}
          admins={admins}
          drivers={drivers}
          salesList={salesList}
          cabangs={cabangs}
        />
      </div>
    </div>
  );
}
