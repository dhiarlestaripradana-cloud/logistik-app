import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_CUSTOMER_SUPPLIER } from "@/components/module-tabs";
import { nowWIB } from "@/lib/utils/date";
import { getCustomerRekapBulanan } from "@/modules/customer/queries";
import { CustomerTable } from "@/modules/customer/components/customer-table";

export const dynamic = "force-dynamic";

export default async function CustomerPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>;
}) {
  const ctx = await requirePagePermission("customer");
  const sp = await searchParams;
  const rekap = await getCustomerRekapBulanan(sp.bulan);
  const currentYM = nowWIB().format("YYYY-MM");

  return (
    <div className="space-y-2">
      <ModuleTabs ctx={ctx} activeHref="/customer" tabs={TABS_CUSTOMER_SUPPLIER} />
      <h1 className="text-2xl font-semibold text-slate-900">Master Customer</h1>
      <p className="text-sm text-slate-500">
        Tarif default Uang Satpam &amp; Uang Gudang terisi otomatis saat pembuatan
        Surat Jalan. Rekap pemakaian Surat Jalan dihitung per bulan (khusus SJ yang
        sudah terverifikasi selesai) dan otomatis mulai dari 0 setiap awal bulan baru.
      </p>
      <div className="pt-4">
        <CustomerTable
          data={rekap.customers}
          bulanYM={rekap.bulanYM}
          bulanLabel={rekap.bulanLabel}
          currentYM={currentYM}
        />
      </div>
    </div>
  );
}
