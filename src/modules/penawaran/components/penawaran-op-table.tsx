"use client";

import { Fragment, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Pencil,
  Printer,
  Lock,
  CheckCircle2,
  AlertCircle,
  Save,
  X,
  Send,
} from "lucide-react";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import type { SalesOptionDTO } from "@/modules/sales-user/queries";
import { lemparSphKeSales, updatePenawaranQuickMeta } from "../actions";
import type { SuratPenawaranListDTO } from "../queries";

export function PenawaranOpTable({
  rows,
  isSuperAdmin = true,
  salesOptions = [],
  defaultTanggal = "",
}: {
  rows: SuratPenawaranListDTO[];
  isSuperAdmin?: boolean;
  salesOptions?: SalesOptionDTO[];
  defaultTanggal?: string;
}) {
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalRow, setModalRow] = useState<SuratPenawaranListDTO | null>(null);
  const [pendingUpdate, startUpdateTransition] = useTransition();
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  // State modal 1-klik Lempar SPH ke Sales
  const [lemparRow, setLemparRow] = useState<SuratPenawaranListDTO | null>(null);
  const [lemparSalesId, setLemparSalesId] = useState("");
  const [lemparTanggal, setLemparTanggal] = useState(defaultTanggal);
  const [lemparCatatan, setLemparCatatan] = useState("");
  const [lemparErr, setLemparErr] = useState<string | null>(null);
  const [lemparToast, setLemparToast] = useState<string | null>(null);
  const [pendingLempar, startLemparTransition] = useTransition();

  const bukaModalLempar = (row: SuratPenawaranListDTO) => {
    setLemparRow(row);
    const matched = row.namaSales
      ? salesOptions.find(
          (s) => s.nama.trim().toLowerCase() === row.namaSales!.trim().toLowerCase()
        )
      : null;
    setLemparSalesId(matched?.id ?? salesOptions[0]?.id ?? "");
    setLemparTanggal(defaultTanggal || row.tanggalISO);
    setLemparCatatan("");
    setLemparErr(null);
  };

  const submitLemparSales = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lemparRow) return;
    setLemparErr(null);
    startLemparTransition(async () => {
      const res = await lemparSphKeSales({
        penawaranId: lemparRow.id,
        salesId: lemparSalesId,
        tanggalJadwal: lemparTanggal,
        catatanJadwal: lemparCatatan,
      });
      if (!res.success) {
        setLemparErr(res.error);
        return;
      }
      setLemparToast(
        `${lemparRow.nomorSurat} berhasil dilempar ke ${res.salesNama} (${res.nomorKunjungan}).`
      );
      setLemparRow(null);
      router.refresh();
    });
  };

  // State quick edit di dalam panel detail
  const [quickStatus, setQuickStatus] = useState<"DRAFT" | "DEAL" | "BATAL">("DRAFT");
  const [quickSales, setQuickSales] = useState("");
  const [quickPic, setQuickPic] = useState("");

  const toStatusOption = (s: string): "DRAFT" | "DEAL" | "BATAL" =>
    s === "DEAL" ? "DEAL" : s === "BATAL" ? "BATAL" : "DRAFT";

  const toggleExpand = (row: SuratPenawaranListDTO) => {
    if (expandedId === row.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(row.id);
    setQuickStatus(toStatusOption(row.status));
    setQuickSales(row.namaSales ?? "");
    setQuickPic(row.picCustomer ?? "");
    setPesanError(null);
    setPesanSukses(null);
  };

  const bukaModalRahasia = (row: SuratPenawaranListDTO) => {
    setModalRow(row);
    setQuickStatus(toStatusOption(row.status));
    setQuickSales(row.namaSales ?? "");
    setQuickPic(row.picCustomer ?? "");
    setPesanError(null);
    setPesanSukses(null);
  };

  const simpanQuickMeta = (id: string, nomorSurat: string) => {
    setPesanError(null);
    setPesanSukses(null);
    startUpdateTransition(async () => {
      const res = await updatePenawaranQuickMeta(id, {
        status: quickStatus,
        namaSales: quickSales,
        picCustomer: quickPic,
      });
      if (!res.success) {
        setPesanError(res.error);
        return;
      }
      setPesanSukses(
        `Status & info Sales/PIC untuk ${nomorSurat} berhasil diperbarui ke ${quickStatus}.`
      );
      router.refresh();
    });
  };

  const renderPanelRahasiaDapur = (r: SuratPenawaranListDTO) => (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 text-white shadow-inner">
      {/* Header Rahasia Dapur + Quick Update Status / Sales / PIC */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Lock size={12} />
            Internal
          </div>
          <h3 className="mt-2 text-base font-bold text-white">
            Kalkulasi {r.nomorSurat} &mdash; {r.namaCustomer}
          </h3>
          <p className="text-xs text-slate-400">
            {isSuperAdmin
              ? "Rincian HPP Modal Snapshot, Markup, Biaya Kemasan, dan CRN di bawah ini"
              : "Rincian Item Penawaran, Biaya Kemasan, CRN, serta pengaturan Status / Sales / PIC"}
          </p>
        </div>

        {/* Form Quick Update Status DRAFT / DEAL, Sales & PIC */}
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-700 bg-slate-800/90 p-3">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
              Nama Sales
            </label>
            <input
              type="text"
              value={quickSales}
              onChange={(e) => setQuickSales(e.target.value)}
              placeholder="Nama Sales..."
              className="w-32 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
              PIC Customer
            </label>
            <input
              type="text"
              value={quickPic}
              onChange={(e) => setQuickPic(e.target.value)}
              placeholder="PIC Customer..."
              className="w-32 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-blue-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
              Status Penawaran
            </label>
            <select
              value={quickStatus}
              onChange={(e) =>
                setQuickStatus(e.target.value as "DRAFT" | "DEAL" | "BATAL")
              }
              className="rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white focus:border-blue-400 focus:outline-none"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="DEAL">DEAL</option>
              <option value="BATAL">BATAL</option>
            </select>
          </div>
          <button
            type="button"
            disabled={pendingUpdate}
            onClick={() => simpanQuickMeta(r.id, r.nomorSurat)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save size={13} />
            {pendingUpdate ? "Menyimpan..." : "Simpan Status/PIC"}
          </button>
        </div>
      </div>

      {pesanError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200">
          <AlertCircle size={14} className="shrink-0 text-red-400" />
          <span>{pesanError}</span>
        </div>
      )}

      {pesanSukses && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3.5 py-2 text-xs text-emerald-200">
          <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
          <span>{pesanSukses}</span>
        </div>
      )}

      {/* Tabel Rincian per Item */}
      <div className="overflow-x-auto rounded-xl border border-slate-700 bg-slate-950/70">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 bg-slate-900/90 text-[11px] uppercase text-slate-400">
            <tr>
              <th className="px-3.5 py-2.5">Nama Barang</th>
              <th className="px-3.5 py-2.5 text-center">Qty</th>
              {isSuperAdmin && (
                <>
                  <th className="px-3.5 py-2.5 text-right">HPP Modal Snapshot</th>
                  <th className="px-3.5 py-2.5 text-center">Markup (%)</th>
                </>
              )}
              <th className="px-3.5 py-2.5 text-right">Biaya Kemasan Total</th>
              <th className="px-3.5 py-2.5 text-right text-purple-300">
                CRN
              </th>
              <th className="px-3.5 py-2.5 text-right text-sky-300">
                <div>Harga Satuan Akhir (PDF)</div>
                {r.pajakPersen > 0 && (
                  <div className="text-[9px] font-semibold normal-case text-sky-400/90">
                    {isSuperAdmin ? `Incl. PPN ${r.pajakPersen}%` : "Incl. PPN"}
                  </div>
                )}
              </th>
              <th className="px-3.5 py-2.5 text-right text-emerald-300">
                <div>Harga Jual Final</div>
                {r.pajakPersen > 0 && (
                  <div className="text-[9px] font-semibold normal-case text-emerald-400/90">
                    {isSuperAdmin ? `Incl. PPN ${r.pajakPersen}%` : "Incl. PPN"}
                  </div>
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {r.items.map((it) => {
              const ppnMult = r.pajakPersen > 0 ? 1 + r.pajakPersen / 100 : 1;
              const hargaJualPdf = toMoney(it.hargaJualFinal * ppnMult);
              const hargaSatuanPdf =
                it.qty > 0 ? toMoney(hargaJualPdf / it.qty) : 0;

              return (
              <tr key={it.id} className="hover:bg-slate-900/50">
                <td className="px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                      {it.kodeBarang}
                    </span>
                    <span className="font-semibold text-white">
                      {it.namaBarang}
                    </span>
                  </div>
                  {it.namaAlias && it.namaAlias.trim() !== "" && (
                    <div className="mt-1 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      Tercetak di PDF: {it.namaAlias}
                    </div>
                  )}
                  {isSuperAdmin && (
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      {it.tipeBarang}
                    </div>
                  )}
                </td>
                <td className="px-3.5 py-3 text-center font-mono font-semibold text-slate-200">
                  {it.qty.toLocaleString("id-ID")} {it.satuan}
                </td>
                {isSuperAdmin && (
                  <>
                    <td className="px-3.5 py-3 text-right font-mono">
                      <div className="font-semibold text-slate-200">
                        {formatRupiah(it.hppSnapshot)} / {it.satuan}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Total HPP: {formatRupiah(it.hppSnapshot * it.qty)}
                      </div>
                      {it.selisihHpp !== 0 && (
                        <div
                          className={cn(
                            "mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold",
                            it.selisihHpp > 0
                              ? "bg-red-500/20 text-red-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          )}
                        >
                          HPP Kini: {formatRupiah(it.hppTerbaru)} (
                          {it.selisihHpp > 0 ? "↑ +" : "↓ "}
                          {formatRupiah(it.selisihHpp)})
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-center font-mono">
                      <span className="rounded-md bg-blue-500/20 px-2 py-0.5 font-bold text-blue-300">
                        +{it.markupPersen}%
                      </span>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {formatRupiah(it.hargaSatuanSetelahMarkup)}/{it.satuan}
                      </div>
                    </td>
                  </>
                )}
                <td className="px-3.5 py-3 text-right font-mono">
                  {it.kemasanDariKita ? (
                    <>
                      <div className="font-semibold text-amber-300">
                        {formatRupiah(it.totalBiayaKemasan)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {it.namaKemasan || "Kemasan"} ({it.qtyKemasan} &times;{" "}
                        {formatRupiah(it.biayaKemasanSatuan)})
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-500">Rp 0 (Wadah Cust)</span>
                  )}
                </td>
                <td className="px-3.5 py-3 text-right font-mono">
                  {it.totalCrn > 0 ? (
                    <div className="rounded-lg border border-purple-500/40 bg-purple-950/60 px-2.5 py-1">
                      <div className="font-bold text-purple-200">
                        {formatRupiah(it.totalCrn)}
                      </div>
                      <div className="text-[10px] text-purple-300/80">
                        {formatRupiah(it.crnPerUnit)} / {it.satuan}
                      </div>
                    </div>
                  ) : (
                    <span className="text-slate-500">Rp 0</span>
                  )}
                </td>
                <td className="px-3.5 py-3 text-right font-mono">
                  <div className="font-semibold text-sky-300">
                    {formatRupiah(hargaSatuanPdf)} / {it.satuan}
                  </div>
                  {r.pajakPersen > 0 && (
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      Excl. PPN: {formatRupiah(it.hargaSatuanAkhir)}/{it.satuan}
                    </div>
                  )}
                </td>
                <td className="px-3.5 py-3 text-right font-mono">
                  <div className="text-sm font-bold text-emerald-400">
                    {formatRupiah(hargaJualPdf)}
                  </div>
                  {r.pajakPersen > 0 && (
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      Excl. PPN: {formatRupiah(it.hargaJualFinal)}
                    </div>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Ringkasan */}
      <div
        className={cn(
          "grid grid-cols-2 gap-3",
          isSuperAdmin
            ? r.pajakPersen > 0
              ? "sm:grid-cols-3 lg:grid-cols-6"
              : "sm:grid-cols-5"
            : r.pajakPersen > 0
              ? "sm:grid-cols-4"
              : "sm:grid-cols-3"
        )}
      >
        {isSuperAdmin && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="text-[10px] uppercase text-slate-400">
              Total HPP Modal
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-slate-200">
              {formatRupiah(r.totalModalHpp)}
            </div>
          </div>
        )}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
          <div className="text-[10px] uppercase text-slate-400">
            Total Biaya Kemasan
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-amber-300">
            {formatRupiah(r.totalKemasanSemua)}
          </div>
        </div>
        <div className="rounded-xl border border-purple-500/40 bg-purple-950/40 p-3">
          <div className="text-[10px] font-bold uppercase text-purple-300">
            Total CRN
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-purple-200">
            {formatRupiah(r.totalCrnSemua)}
          </div>
        </div>
        {isSuperAdmin && (
          <div
            className={cn(
              "rounded-xl border p-3",
              r.isRugiAktual
                ? "border-red-500/60 bg-red-950/60"
                : "border-emerald-500/40 bg-emerald-950/40"
            )}
          >
            <div
              className={cn(
                "text-[10px] font-bold uppercase",
                r.isRugiAktual ? "text-red-300" : "text-emerald-300"
              )}
            >
              Estimasi Margin Bersih Kita
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-emerald-300">
              {r.estimasiLabaBersih >= 0 ? "+" : ""}
              {formatRupiah(r.estimasiLabaBersih)}
            </div>
            {r.totalModalHppTerbaru !== r.totalModalHpp && (
              <div
                className={cn(
                  "mt-1 text-[10px] font-bold",
                  r.isRugiAktual ? "text-red-300" : "text-amber-300"
                )}
              >
                {r.isRugiAktual
                  ? `⚠️ HPP Kini: RUGI ${formatRupiah(r.estimasiLabaAktual)}`
                  : `HPP Kini: ${r.estimasiLabaAktual >= 0 ? "+" : ""}${formatRupiah(r.estimasiLabaAktual)}`}
              </div>
            )}
          </div>
        )}
        {r.pajakPersen > 0 && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-950/40 p-3">
            <div className="text-[10px] font-bold uppercase text-sky-300">
              {isSuperAdmin ? `PPN (${r.pajakPersen}%)` : "PPN (Included)"}
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-sky-200">
              +{formatRupiah(r.nominalPajak)}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-400">
              DPP: {formatRupiah(r.subtotal)}
            </div>
          </div>
        )}
        <div className="rounded-xl border border-slate-700 bg-slate-800 p-3">
          <div className="text-[10px] uppercase text-slate-300">
            {isSuperAdmin
              ? r.pajakPersen > 0
                ? `Grand Total (Incl. PPN ${r.pajakPersen}%)`
                : "Grand Total (Pajak 0%)"
              : r.pajakPersen > 0
                ? "Grand Total (Incl. PPN)"
                : "Grand Total (Excl. PPN)"}
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-white">
            {formatRupiah(r.grandTotal)}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {lemparToast && (
        <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-emerald-600" />
            {lemparToast}
          </span>
          <button
            type="button"
            onClick={() => setLemparToast(null)}
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Nomor &amp; Tanggal</th>
              <th className="px-4 py-3">Customer / PIC / Sales</th>
              <th className="px-4 py-3">Ringkasan Item</th>
              <th className="px-4 py-3 text-right">Subtotal</th>
              <th className="px-4 py-3 text-right">Grand Total</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const isExpanded = expandedId === r.id;
              return (
                <Fragment key={r.id}>
                  <tr
                    className={cn(
                      "align-top transition hover:bg-slate-50/80",
                      isExpanded && "bg-blue-50/30"
                    )}
                  >
                    {/* Nomor & Tanggal */}
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {r.nomorSurat}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {r.tanggal}
                      </div>
                      {r.cabangHargaNama && (
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          Wilayah: {r.cabangHargaNama}
                        </span>
                      )}
                    </td>

                    {/* Customer, PIC & Sales */}
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {r.namaCustomer}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                        {r.picCustomer && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                            PIC: {r.picCustomer}
                          </span>
                        )}
                        {r.namaSales && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">
                            Sales: {r.namaSales}
                          </span>
                        )}
                        {!r.picCustomer && !r.namaSales && (
                          <span className="text-slate-400">
                            Tanpa info PIC/Sales
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Kolom Mata Elang: Ringkasan Item [Nama Barang] - [Qty] @ [Rp Harga Satuan Akhir PDF] */}
                    <td className="px-4 py-3.5">
                      <ul className="space-y-1 text-xs">
                        {r.items.map((it) => {
                          const ppnMult =
                            r.pajakPersen > 0 ? 1 + r.pajakPersen / 100 : 1;
                          const totalBarisPdf = toMoney(
                            it.hargaJualFinal * ppnMult
                          );
                          const hargaSatuanPdf =
                            it.qty > 0
                              ? toMoney(totalBarisPdf / it.qty)
                              : 0;
                          return (
                            <li
                              key={it.id}
                              className="flex flex-wrap items-baseline gap-1 text-slate-700"
                            >
                              <span className="font-semibold text-slate-900">
                                {it.namaBarang}
                              </span>
                              <span className="text-slate-400">&mdash;</span>
                              <span className="font-mono font-medium text-slate-700">
                                {it.qty.toLocaleString("id-ID")} {it.satuan}
                              </span>
                              <span className="text-slate-400">@</span>
                              <span className="font-mono font-semibold text-emerald-700">
                                {formatRupiah(hargaSatuanPdf)}
                              </span>
                              {r.pajakPersen > 0 && (
                                <span className="rounded bg-sky-100 px-1 py-0.2 text-[9px] font-bold text-sky-700">
                                  Inc. PPN
                                </span>
                              )}
                              {it.totalCrn > 0 && (
                                <span
                                  title={`Dana Titipan / CRN: ${formatRupiah(it.totalCrn)}`}
                                  className="rounded bg-purple-100 px-1.5 py-0.2 font-mono text-[10px] font-bold text-purple-800"
                                >
                                  CRN
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </td>

                    {/* Subtotal */}
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium text-slate-700">
                      {formatRupiah(r.subtotal)}
                    </td>

                    {/* Grand Total */}
                    <td className="px-4 py-3.5 text-right font-mono text-sm font-bold text-slate-900">
                      {formatRupiah(r.grandTotal)}
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <Badge
                          level={
                            r.status === "DEAL"
                              ? "HIJAU"
                              : r.status === "BATAL"
                                ? "MERAH"
                                : "KUNING"
                          }
                        >
                          {r.status}
                        </Badge>
                        {r.status === "DRAFT" && r.jadwalSalesAktif && (
                          <span
                            title={`Jadwal ${r.jadwalSalesAktif.nomorKunjungan}`}
                            className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-800"
                          >
                            Di Sales: {r.jadwalSalesAktif.salesNama}
                          </span>
                        )}
                        {isSuperAdmin && r.status !== "BATAL" && r.isRugiAktual && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            HPP Naik (Rugi)
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Aksi: Lihat Detail (Expand / Modal), Edit, Cetak PDF */}
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleExpand(r)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition",
                            isExpanded
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          <Eye size={13} />
                          Lihat Detail
                          {isExpanded ? (
                            <ChevronUp size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )}
                        </button>

                        {r.status === "DRAFT" &&
                          !r.jadwalSalesAktif &&
                          salesOptions.length > 0 && (
                            <button
                              type="button"
                              onClick={() => bukaModalLempar(r)}
                              className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 transition hover:bg-orange-100"
                            >
                              <Send size={12} />
                              Lempar Sales
                            </button>
                          )}

                        <Link
                          href={`/penawaran/${r.id}/edit`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil size={13} />
                          Edit
                        </Link>

                        <a
                          href={`/api/penawaran/${r.id}/pdf`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Printer size={13} />
                          PDF
                        </a>
                      </div>
                    </td>
                  </tr>

                  {/* Expandable Row: Rahasia Dapur */}
                  {isExpanded && (
                    <tr>
                      <td colSpan={7} className="bg-slate-100/70 px-4 py-4">
                        <div className="mb-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => bukaModalRahasia(r)}
                            className="text-xs font-semibold text-blue-700 underline hover:text-blue-900"
                          >
                            Buka di Layar Penuh (Modal)
                          </button>
                        </div>
                        {renderPanelRahasiaDapur(r)}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal 1-Klik Lempar SPH ke Sales */}
      <Dialog
        open={Boolean(lemparRow)}
        onClose={() => setLemparRow(null)}
        title="Lempar Surat Penawaran ke Sales"
      >
        {lemparRow && (
          <form onSubmit={submitLemparSales} className="space-y-4">
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3 text-xs">
              <div className="font-mono font-bold text-slate-900">
                {lemparRow.nomorSurat}
              </div>
              <div className="mt-0.5 font-semibold text-slate-800">
                {lemparRow.namaCustomer}
              </div>
              <div className="mt-0.5 text-slate-600">
                {lemparRow.jumlahItem} item · Total{" "}
                <strong className="font-mono text-slate-900">
                  {formatRupiah(lemparRow.grandTotal)}
                </strong>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Pilih Akun Sales *
              </label>
              <select
                value={lemparSalesId}
                onChange={(e) => setLemparSalesId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="">-- Pilih Sales --</option>
                {salesOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} (@{s.username})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Nama Sales pada dokumen SPH otomatis disinkronkan dengan sales terpilih.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tanggal Jadwal Kunjungan *
              </label>
              <input
                type="date"
                value={lemparTanggal}
                onChange={(e) => setLemparTanggal(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan untuk Sales (Opsional)
              </label>
              <textarea
                rows={2}
                value={lemparCatatan}
                onChange={(e) => setLemparCatatan(e.target.value)}
                placeholder="Misal: Temui PIC jam 10.00, tawarkan termin 30 hari..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {lemparErr && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {lemparErr}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLemparRow(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={pendingLempar}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                <Send size={13} />
                {pendingLempar ? "Mengirim..." : "Lempar ke HP Sales"}
              </button>
            </div>
          </form>
        )}
      </Dialog>

      {/* Modal Rahasia Dapur (Jika Admin memilih tampilan Modal) */}
      {modalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-slate-900 p-2 shadow-2xl">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setModalRow(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <X size={15} />
                Tutup Modal
              </button>
            </div>
            {renderPanelRahasiaDapur(modalRow)}
          </div>
        </div>
      )}
    </>
  );
}
