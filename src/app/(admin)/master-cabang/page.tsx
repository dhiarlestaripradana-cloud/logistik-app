import { requirePageSuperAdmin } from "@/lib/auth-guard";
import { getCabangList } from "@/modules/cabang/queries";
import { CabangTable } from "@/modules/cabang/components/cabang-table";

export const dynamic = "force-dynamic";

export default async function MasterCabangPage() {
  await requirePageSuperAdmin();
  const data = await getCabangList();

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">Master Cabang</h1>
      <p className="text-sm text-slate-500">
        Kelola cabang operasional (Bekasi, Solo, dll.). Setiap cabang memiliki Buku Kas
        dan transaksi terpisah, serta dapat difilter terpisah maupun digabung pada Laporan.
      </p>
      <div className="pt-4">
        <CabangTable data={data} />
      </div>
    </div>
  );
}
