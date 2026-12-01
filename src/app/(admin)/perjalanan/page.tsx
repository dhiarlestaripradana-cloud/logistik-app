import { requirePagePermission, resolveCabangScope } from "@/lib/auth-guard";
import { ModuleTabs, TABS_SURAT_JALAN } from "@/components/module-tabs";
import { getPerjalananList } from "@/modules/perjalanan/queries";
import { PerjalananTable } from "@/modules/perjalanan/components/perjalanan-table";

export const dynamic = "force-dynamic";

export default async function PerjalananPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cabangId?: string }>;
}) {
  const ctx = await requirePagePermission("perjalanan");
  const sp = await searchParams;
  const scopedCabangId = resolveCabangScope(ctx, sp.cabangId);
  const data = await getPerjalananList(sp.q, scopedCabangId);

  return (
    <div className="space-y-2">
      <ModuleTabs ctx={ctx} activeHref="/perjalanan" tabs={TABS_SURAT_JALAN} />
      <h1 className="text-2xl font-semibold text-slate-900">
        Surat Jalan / Perjalanan{ctx.cabangNama ? ` — Cabang ${ctx.cabangNama}` : ""}
      </h1>
      <p className="text-sm text-slate-500">
        Pusat monitoring seluruh penugasan pengiriman. Uang jalan trip aktif
        terhitung sebagai Dana Pending — Buku Kas baru terpotong saat verifikasi.
      </p>
      <div className="pt-4">
        <PerjalananTable data={data} showCabangFilter={ctx.cabangId === null} />
      </div>
    </div>
  );
}
