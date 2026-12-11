import { Banknote, Landmark, Printer, Wallet } from "lucide-react";
import {
  hasPermission,
  requirePagePermission,
  resolveCabangScope,
} from "@/lib/auth-guard";
import { formatRupiah } from "@/lib/utils/date";
import { getCabangAktifOptions, getSemuaCabangOptions } from "@/modules/cabang/queries";
import {
  getArusKasList,
  getSaldoKasDetail,
  getSaldoKasPerCabang,
} from "@/modules/kas/queries";
import { periodeDefault } from "@/modules/analitik/queries";
import { KasClient } from "@/modules/kas/components/kas-table";

export const dynamic = "force-dynamic";

export default async function KasPage({
  searchParams,
}: {
  searchParams: Promise<{
    dari?: string;
    sampai?: string;
    cabangId?: string;
    metodeKas?: string;
  }>;
}) {
  const ctx = await requirePagePermission("kas");
  const sp = await searchParams;
  const def = periodeDefault();
  const dari = sp.dari || def.dari;
  const sampai = sp.sampai || def.sampai;
  const scopedCabangId = resolveCabangScope(ctx, sp.cabangId);
  const metodeKas =
    sp.metodeKas === "TUNAI" || sp.metodeKas === "REKENING"
      ? sp.metodeKas
      : null;
  const canChooseCabang = ctx.cabangId === null;
  const canInputManual = hasPermission(ctx, "kas_manual");

  const [data, saldoDetail, saldoPerCabang, cabangAktif, semuaCabang] =
    await Promise.all([
      getArusKasList({ dari, sampai, cabangId: scopedCabangId, metodeKas }),
      getSaldoKasDetail(scopedCabangId),
      canChooseCabang ? getSaldoKasPerCabang() : Promise.resolve([]),
      canChooseCabang ? getCabangAktifOptions() : Promise.resolve([]),
      canChooseCabang ? getSemuaCabangOptions() : Promise.resolve([]),
    ]);

  const qsObj: Record<string, string> = { dari, sampai };
  if (scopedCabangId) qsObj.cabangId = scopedCabangId;
  if (metodeKas) qsObj.metodeKas = metodeKas;
  const qs = new URLSearchParams(qsObj).toString();

  const selectedCabangNama = scopedCabangId
    ? ctx.cabangNama ??
      semuaCabang.find((c) => c.id === scopedCabangId)?.nama ??
      null
    : null;

  const inputCls =
    "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900";

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">
        Buku Kas Umum{selectedCabangNama ? ` — Cabang ${selectedCabangNama}` : ""}
      </h1>
      <p className="text-sm text-slate-500">
        Ledger terpadu seluruh arus uang per cabang &amp; 2 dompet (Tunai dan Rekening/Transfer):
        input manual, potongan otomatis Operasional Kantor, dan settlement trip.
      </p>

      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Banknote size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-emerald-700">
                Dompet Tunai{selectedCabangNama ? ` (${selectedCabangNama})` : ""}
              </div>
              <div className="truncate text-lg font-semibold text-slate-900">
                {formatRupiah(saldoDetail.tunai)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-white px-4 py-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <Landmark size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-blue-700">
                Dompet Rekening{selectedCabangNama ? ` (${selectedCabangNama})` : ""}
              </div>
              <div className="truncate text-lg font-semibold text-slate-900">
                {formatRupiah(saldoDetail.rekening)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-800">
              <Wallet size={20} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-600">
                {selectedCabangNama
                  ? `Total Kas ${selectedCabangNama}`
                  : "Total Saldo Gabungan"}
              </div>
              <div className="truncate text-lg font-semibold text-slate-900">
                {formatRupiah(saldoDetail.total)}
              </div>
            </div>
          </div>
        </div>

        {canChooseCabang && !scopedCabangId && saldoPerCabang.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {saldoPerCabang.map((c) => (
              <div
                key={c.cabangId}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <div className="text-[11px] font-semibold text-slate-600">
                  Kas {c.nama}: {formatRupiah(c.saldo)}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Tunai {formatRupiah(c.saldoTunai)} · Rekening{" "}
                  {formatRupiah(c.saldoRekening)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Filter periode + cabang + dompet + cetak resmi */}
        <form method="GET" className="flex flex-wrap items-end gap-2 pt-1">
          {canChooseCabang && (
            <div className="w-44">
              <label
                htmlFor="cabangId"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Cabang
              </label>
              <select
                suppressHydrationWarning
                id="cabangId"
                name="cabangId"
                defaultValue={scopedCabangId ?? ""}
                className={inputCls}
              >
                <option value="">Semua Cabang (Gabungan)</option>
                {semuaCabang.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.kode})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="w-44">
            <label
              htmlFor="metodeKas"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              Dompet / Metode
            </label>
            <select
              suppressHydrationWarning
              id="metodeKas"
              name="metodeKas"
              defaultValue={metodeKas ?? ""}
              className={inputCls}
            >
              <option value="">Semua Dompet</option>
              <option value="TUNAI">Dompet Tunai</option>
              <option value="REKENING">Dompet Rekening</option>
            </select>
          </div>
          <div>
            <label htmlFor="dari" className="mb-1 block text-xs font-medium text-slate-500">
              Dari
            </label>
            <input suppressHydrationWarning id="dari" name="dari" type="date" defaultValue={dari} className={inputCls} />
          </div>
          <div>
            <label htmlFor="sampai" className="mb-1 block text-xs font-medium text-slate-500">
              Sampai
            </label>
            <input suppressHydrationWarning id="sampai" name="sampai" type="date" defaultValue={sampai} className={inputCls} />
          </div>
          <button
            suppressHydrationWarning
            type="submit"
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Terapkan
          </button>
          <a
            href={`/api/pdf/buku-kas?${qs}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Printer size={15} /> Cetak PDF Buku Kas
          </a>
        </form>
      </div>

      <div className="pt-4">
        <KasClient
          data={data}
          canInputManual={canInputManual}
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
