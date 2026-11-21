import Link from "next/link";
import { Plus, FileSpreadsheet, Printer } from "lucide-react";
import { requireAdmin } from "@/lib/auth-guard";
import {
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
  await requireAdmin();
  const sp = await searchParams;
  const customerFilter = sp.customer ?? "";
  const barangFilter = sp.barang ?? "";
  const startDateFilter = sp.startDate ?? "";
  const endDateFilter = sp.endDate ?? "";

  const [rows, filterOptions] = await Promise.all([
    getSuratPenawaranList({
      customer: customerFilter,
      barang: barangFilter,
      startDate: startDateFilter,
      endDate: endDateFilter,
    }),
    getPenawaranFilterOptions(),
  ]);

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            OP Dashboard Surat Penawaran
          </h1>
          <p className="text-xs text-slate-500">
            Kelola penawaran produk racikan (mixing) maupun bahan murni beserta rincian internal HPP, Markup, Kemasan &amp; CRN.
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
          <PenawaranOpTable rows={rows} />
        )}
      </div>
    </div>
  );
}
