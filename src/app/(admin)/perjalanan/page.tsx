import { getPerjalananList } from "@/modules/perjalanan/queries";
import { PerjalananTable } from "@/modules/perjalanan/components/perjalanan-table";

export const dynamic = "force-dynamic";

export default async function PerjalananPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const data = await getPerjalananList(sp.q);

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">Surat Jalan / Perjalanan</h1>
      <p className="text-sm text-slate-500">
        Pusat monitoring seluruh penugasan pengiriman. Uang jalan trip aktif
        terhitung sebagai Dana Pending — Buku Kas baru terpotong saat verifikasi
      </p>
      <div className="pt-4">
        <PerjalananTable data={data} />
      </div>
    </div>
  );
}
