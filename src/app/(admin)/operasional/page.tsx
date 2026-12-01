import { Wallet } from "lucide-react";
import { requirePagePermission, resolveCabangScope } from "@/lib/auth-guard";
import { formatRupiah } from "@/lib/utils/date";
import { getCabangAktifOptions, getSemuaCabangOptions } from "@/modules/cabang/queries";
import {
  getOperasionalList,
  getSaldoKas,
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

  const [data, saldo, cabangAktif, semuaCabang] = await Promise.all([
    getOperasionalList(scopedCabangId),
    getSaldoKas(scopedCabangId),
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
        Setiap entri otomatis memotong saldo Buku Kas cabang terkait dalam satu
        transaksi atomik.
      </p>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="inline-flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
            <Wallet size={20} />
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {selectedCabangNama
                ? `Saldo Kas Cabang ${selectedCabangNama}`
                : "Total Saldo Kas Gabungan"}
            </div>
            <div className="text-xl font-semibold text-slate-900">
              {formatRupiah(saldo)}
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
          showCabangColumn={canChooseCabang && !scopedCabangId}
          cabangs={cabangAktif}
          defaultCabangId={scopedCabangId ?? undefined}
          lockedCabangNama={ctx.cabangNama}
        />
      </div>
    </div>
  );
}
