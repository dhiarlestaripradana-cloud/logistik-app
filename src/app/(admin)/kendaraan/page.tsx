import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_KENDARAAN_BBM } from "@/components/module-tabs";
import { getKendaraanList } from "@/modules/kendaraan/queries";
import { KendaraanTable } from "@/modules/kendaraan/components/kendaraan-table";

export const dynamic = "force-dynamic";

export default async function KendaraanPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const ctx = await requirePagePermission("kendaraan");
  const sp = await searchParams;
  const data = await getKendaraanList(sp.q);

  return (
    <div className="space-y-2">
      <ModuleTabs ctx={ctx} activeHref="/kendaraan" tabs={TABS_KENDARAAN_BBM} />
      <h1 className="text-2xl font-semibold text-slate-900">Master Kendaraan</h1>
      <p className="text-sm text-slate-500">
        Umur armada dihitung real-time dari tanggal pembelian. Badge Pajak/KIR:
        kuning = jatuh tempo ≤ 30 hari (1 bulan), merah = ≤ 7 hari atau terlambat.
      </p>
      <div className="pt-4">
        <KendaraanTable data={data} />
      </div>
    </div>
  );
}