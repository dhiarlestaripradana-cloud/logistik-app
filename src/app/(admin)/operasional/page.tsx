import { Banknote, Landmark, Wallet } from "lucide-react";
import { requirePagePermission, resolveCabangScope } from "@/lib/auth-guard";
import { formatRupiah } from "@/lib/utils/date";
import { getCabangAktifOptions, getSemuaCabangOptions } from "@/modules/cabang/queries";
import {
  getOperasionalList,
  getSaldoKasDetail,
} from "@/modules/operasional-lain/queries";
import { OperasionalClient } from "@/modules/operasional-lain/components/operasional-table";

export const dynamic = "force-dynamic";

export default async function OperasionalPage({
  searchParams,
}: {
  searchParams: Promise<{ cabangId?: string }>;
}) {
  const ctx = await requirePagePermission("operasional");
  const sp = await searchParams;
  const scopedCabangId = resolveCabangScope(ctx, sp.cabangId);
  const canChooseCabang = ctx.cabangId === null;

  const [data, saldoDetail, cabangAktif, semuaCabang] = await Promise.all([
    getOperasionalList(scopedCabangId),
    getSaldoKasDetail(scopedCabangId),
    canChooseCabang ? getCabangAktifOptions() : Promise.resolve([]),
    canChooseCabang ? getSemuaCabangOptions() : Promise.resolve([]),
  ]);

  const selectedCabangNama = scopedCabangId
    ? ctx.cabangNama ??
      semuaCabang.find((c) => c.id === scopedCabangId)?.nama ??
      null
    : null;

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">
        Operasional Kantor{selectedCabangNama ? ` — Cabang ${selectedCabangNama}` : ""}
      </h1>
      <p className="text-sm text-slate-500">
        Pengeluaran non-driver (ATK, listrik/air, servis bengkel kantor, dll).
        Setiap entri otomatis memotong saldo Dompet Tunai atau Dompet Rekening cabang terkait
        dalam satu transaksi atomik.
      </p>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <div className="inline-flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Banknote size={18} />
            </div>
            <div>
              <div className="text-[11px] font-medium text-emerald-700">Dompet Tunai</div>
              <div className="text-base font-semibold text-slate-900">
                {formatRupiah(saldoDetail.tunai)}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-3 rounded-xl border border-blue-200 bg-white px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <Landmark size={18} />
            </div>
            <div>
              <div className="text-[11px] font-medium text-blue-700">Dompet Rekening</div>
              <div className="text-base font-semibold text-slate-900">
                {formatRupiah(saldoDetail.rekening)}
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-200 text-slate-800">
              <Wallet size={18} />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-600">
                {selectedCabangNama
                  ? `Total Kas ${selectedCabangNama}`
                  : "Total Kas Gabungan"}
              </div>
              <div className="text-base font-semibold text-slate-900">
                {formatRupiah(saldoDetail.total)}
              </div>
            </div>
          </div>
        </div>

        {canChooseCabang && (
          <form method="GET" className="flex items-end gap-2">
            <div>
              <label
                htmlFor="op-filter-cabang"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Filter Cabang
              </label>
              <select
                suppressHydrationWarning
                id="op-filter-cabang"
                name="cabangId"
                defaultValue={scopedCabangId ?? ""}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-900"
              >
                <option value="">Semua Cabang</option>
                {semuaCabang.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.kode})
                  </option>
                ))}
              </select>
            </div>
            <button
              suppressHydrationWarning
              type="submit"
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Terapkan
            </button>
          </form>
        )}
      </div>

      <div className="pt-4">
        <OperasionalClient
          data={data}
          isSuperAdmin={ctx.isSuperAdmin}
          showCabangColumn={canChooseCabang && !scopedCabangId}
          cabangs={cabangAktif}
          defaultCabangId={scopedCabangId ?? undefined}
          lockedCabangNama={ctx.cabangNama}
        />
      </div>
    </div>
  );
}
