import { requirePagePermission, resolveCabangScope } from "@/lib/auth-guard";
import { ModuleTabs, TABS_SURAT_JALAN } from "@/components/module-tabs";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import {
  getCustomerOpsiEksternal,
  getSjEksternalList,
} from "@/modules/sj-eksternal/queries";
import { SjEksternalClient } from "@/modules/sj-eksternal/components/sj-eksternal-table";

export const dynamic = "force-dynamic";

export default async function SjEksternalPage() {
  const ctx = await requirePagePermission("sj_eksternal");
  const scopedCabangId = resolveCabangScope(ctx);
  const canChooseCabang = ctx.cabangId === null;

  const [data, customers, cabangs] = await Promise.all([
    getSjEksternalList(scopedCabangId),
    getCustomerOpsiEksternal(),
    canChooseCabang ? getCabangAktifOptions() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-2">
      <ModuleTabs
        ctx={ctx}
        activeHref="/surat-jalan-eksternal"
        tabs={TABS_SURAT_JALAN}
      />
      <h1 className="text-2xl font-semibold text-slate-900">
        Surat Jalan Eksternal{ctx.cabangNama ? ` — Cabang ${ctx.cabangNama}` : ""}
      </h1>
      <p className="text-sm text-slate-500">
        Dokumen pengantar untuk armada luar (canvas sales, ojek online, ekspedisi
        atau sewa truk). Terpisah penuh dari kasbon sopir internal — dokumen ini
        <b> tidak pernah</b> menyentuh uang jalan, uang satpam/gudang, maupun Buku Kas.
      </p>
      <div className="pt-4">
        <SjEksternalClient
          data={data}
          customers={customers}
          showCabangFilter={canChooseCabang}
          cabangs={cabangs}
          lockedCabangNama={ctx.cabangNama}
        />
      </div>
    </div>
  );
}
