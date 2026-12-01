import Link from "next/link";
import { Plus, FileSpreadsheet, Printer, AlertTriangle } from "lucide-react";
import { requirePagePermission } from "@/lib/auth-guard";
import { ModuleTabs, TABS_KATALOG_PENAWARAN } from "@/components/module-tabs";
import { prisma } from "@/lib/db";
import { formatDateInputWIB, formatRupiah, todayDateWIB } from "@/lib/utils/date";
import { getSalesAktifOptions } from "@/modules/sales-user/queries";
import {
  getAlertHargaDealKedaluwarsa,
  getPenawaranFilterOptions,
  getSuratPenawaranList,
} from "@/modules/penawaran/queries";
import { PenawaranFilterBar } from "@/modules/penawaran/components/penawaran-filter-bar";
import { PenawaranOpTable } from "@/modules/penawaran/components/penawaran-op-table";

export const dynamic = "force-dynamic";

export default async function PenawaranListPage({
  searchParams,
}: {
  searchParams: Promise<{
    customer?: string;
    barang?: string;
    startDate?: string;
    endDate?: string;
  }>;
}) {
  const ctx = await requirePagePermission("penawaran");
  const sp = await searchParams;
  const customerFilter = sp.customer ?? "";
  const barangFilter = sp.barang ?? "";
  const startDateFilter = sp.startDate ?? "";
  const endDateFilter = sp.endDate ?? "";

  const [
    rawRows,
    filterOptions,
    supplierNames,
    customerNames,
    alertHargaDeal,
    salesOptions,
  ] = await Promise.all([
      getSuratPenawaranList({
        customer: customerFilter,
        barang: barangFilter,
        startDate: startDateFilter,
        endDate: endDateFilter,
      }),
      getPenawaranFilterOptions(),
      ctx.isSuperAdmin
        ? Promise.resolve([])
        : prisma.supplier.findMany({ select: { namaPt: true } }),
      ctx.isSuperAdmin
        ? Promise.resolve([])
        : prisma.customer.findMany({ select: { nama: true } }),
      ctx.isSuperAdmin ? getAlertHargaDealKedaluwarsa() : Promise.resolve([]),
      getSalesAktifOptions(),
    ]);
  const defaultTanggal = formatDateInputWIB(todayDateWIB());

  let rows = rawRows;
  if (!ctx.isSuperAdmin) {
    const suppSet = new Set(supplierNames.map((s) => s.namaPt.trim().toLowerCase()));
    const custSet = new Set(customerNames.map((c) => c.nama.trim().toLowerCase()));
    rows = rawRows
      .filter((r) => {
        // Sembunyikan surat penawaran khusus Nego Supplier dari Admin Penawaran
        if (!r.namaSales) {
          const key = r.namaCustomer.trim().toLowerCase();
          if (suppSet.has(key) && !custSet.has(key)) return false;
        }
        return true;
      })
      .map((r) => ({
        ...r,
        totalModalHpp: 0,
        totalModalHppTerbaru: 0,
        totalOngkirSemua: 0,
        estimasiLabaBersih: 0,
        estimasiLabaAktual: 0,
        hasKenaikanHpp: false,
        isRugiAktual: false,
        items: r.items.map((it) => ({
          ...it,
          hppSnapshot: 0,
          hppTerbaru: 0,
          selisihHpp: 0,
          markupPersen: 0,
          ongkirPerSatuan: 0,
          totalOngkir: 0,
          marginAktualTotal: 0,
        })),
      }));
  }

  const pdfParams = new URLSearchParams();
  if (customerFilter) pdfParams.set("customer", customerFilter);
  if (barangFilter) pdfParams.set("barang", barangFilter);
  if (startDateFilter) pdfParams.set("startDate", startDateFilter);
  if (endDateFilter) pdfParams.set("endDate", endDateFilter);
  const pdfQuery = pdfParams.toString();
  const rekapPdfUrl = pdfQuery
    ? `/api/pdf/laporan-penawaran?${pdfQuery}`
    : "/api/pdf/laporan-penawaran";

  return (
    <div className="space-y-5">
      <ModuleTabs
        ctx={ctx}
        activeHref="/penawaran"
        tabs={TABS_KATALOG_PENAWARAN}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {ctx.isSuperAdmin
              ? "OP Dashboard Surat Penawaran"
              : "Daftar Surat Penawaran"}
          </h1>
          <p className="text-xs text-slate-500">
            {ctx.isSuperAdmin
              ? "Kelola penawaran produk racikan (mixing) maupun bahan murni beserta rincian internal HPP, Markup, Kemasan & CRN."
              : "Kelola surat penawaran customer beserta kemasan, CRN, dan cetak PDF resmi."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={rekapPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer size={16} />
            Cetak Rekap PDF
          </a>
          <Link
            href="/penawaran/buat-baru"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus size={16} />
            Buat Penawaran Baru
          </Link>
        </div>
      </div>

      {/* Radar Penyesuaian Harga DEAL Customer (Khusus Super Admin) */}
      {ctx.isSuperAdmin && alertHargaDeal.length > 0 && (
        <div
          id="radar-harga-deal"
          className="overflow-hidden rounded-2xl border border-red-200 bg-red-50/70 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200/80 bg-red-100/70 px-5 py-3">
            <div className="flex items-center gap-2 text-red-900">
              <AlertTriangle size={16} className="shrink-0 text-red-600" />
              <span className="text-sm font-bold">
                Radar Kenaikan Harga Bahan: {alertHargaDeal.length} Harga DEAL
                Customer Perlu Penawaran Baru
              </span>
            </div>
            <span className="text-[11px] font-medium text-red-700">
              Otomatis hilang setelah SPH DEAL baru diterbitkan
            </span>
          </div>
          <div className="divide-y divide-red-200/60 bg-white/80">
            {alertHargaDeal.map((al) => {
              const qp = new URLSearchParams({
                customer: al.namaCustomer,
                barang: al.barangKey,
                ...(al.cabangHargaId ? { cabangHargaId: al.cabangHargaId } : {}),
              }).toString();
              return (
                <div
                  key={al.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          al.level === "MERAH"
                            ? "rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white"
                            : "rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white"
                        }
                      >
                        {al.level === "MERAH"
                          ? `RUGI ${formatRupiah(al.marginAktualSatuan)}/${al.satuan}`
                          : `MARGIN TIPIS ${al.marginAktualPersen}%`}
                      </span>
                      <span className="font-bold text-slate-900">
                        {al.namaCustomer}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="font-semibold text-slate-800">
                        {al.kodeBarang} — {al.namaBarang}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      DEAL lama ({al.nomorSurat}, {al.tanggalDeal}):{" "}
                      <strong className="font-mono text-slate-900">
                        {formatRupiah(al.hargaDealNetSatuan)}/{al.satuan}
                      </strong>{" "}
                      · HPP saat deal{" "}
                      <span className="font-mono">
                        {formatRupiah(al.hppSaatDeal)}
                      </span>{" "}
                      → HPP terbaru{" "}
                      <strong className="font-mono text-red-700">
                        {formatRupiah(al.hppTerbaru)}/{al.satuan}
                      </strong>
                    </div>
                  </div>
                  <Link
                    href={`/penawaran/buat-baru?${qp}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    <Plus size={13} />
                    Buat Penawaran Baru
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Tingkat Lanjut: Customer, Barang & Rentang Tanggal */}
      <PenawaranFilterBar
        options={filterOptions}
        initialCustomer={customerFilter}
        initialBarang={barangFilter}
        initialStartDate={startDateFilter}
        initialEndDate={endDateFilter}
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <FileSpreadsheet size={38} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Tidak ada Surat Penawaran yang ditemukan
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Ubah filter pencarian (Customer / Barang / Tanggal) atau klik tombol &ldquo;Buat Penawaran Baru&rdquo;.
            </p>
          </div>
        ) : (
          <PenawaranOpTable
            rows={rows}
            isSuperAdmin={ctx.isSuperAdmin}
            salesOptions={salesOptions}
            defaultTanggal={defaultTanggal}
          />
        )}
      </div>
    </div>
  );
}
