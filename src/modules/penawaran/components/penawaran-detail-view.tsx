"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  History,
  Lock,
  Pencil,
  Printer,
  Save,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { updatePenawaranQuickMeta } from "../actions";
import type { SuratPenawaranDetailDTO } from "../queries";

const STATUS_KUNJUNGAN_TEXT: Record<string, string> = {
  TERJADWAL: "Terjadwal",
  SELESAI: "Selesai",
  MENUNGGU_VERIFIKASI_NEGO: "Menunggu Verifikasi Nego",
  NEGO_DISETUJUI: "Nego Disetujui (DEAL)",
  NEGO_DITOLAK: "Nego Ditolak",
  MENUNGGU_VERIFIKASI_BATAL: "Menunggu Verifikasi Batal",
  DIBATALKAN: "Dibatalkan",
};

export function PenawaranDetailView({
  d,
  isSuperAdmin,
}: {
  d: SuratPenawaranDetailDTO;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [quickStatus, setQuickStatus] = useState<"DRAFT" | "DEAL" | "BATAL">(
    d.status === "DEAL" ? "DEAL" : d.status === "BATAL" ? "BATAL" : "DRAFT"
  );
  const [quickSales, setQuickSales] = useState(d.namaSales ?? "");
  const [quickPic, setQuickPic] = useState(d.picCustomer ?? "");
  const [pending, startTransition] = useTransition();
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  const ppnMult = d.pajakPersen > 0 ? 1 + d.pajakPersen / 100 : 1;

  const simpanQuickMeta = () => {
    setPesanError(null);
    setPesanSukses(null);
    startTransition(async () => {
      const res = await updatePenawaranQuickMeta(d.id, {
        status: quickStatus,
        namaSales: quickSales,
        picCustomer: quickPic,
      });
      if (!res.success) {
        setPesanError(res.error);
        return;
      }
      setPesanSukses(
        `Status & info Sales/PIC untuk ${d.nomorSurat} berhasil diperbarui ke ${quickStatus}.`
      );
      router.refresh();
    });
  };

  const infoUtama: Array<[string, string]> = [
    ["Customer / Tujuan", d.namaCustomer],
    ["PIC Customer", d.picCustomer || "—"],
    ["Sales Penanggung Jawab", d.namaSales || "— (Nego Supplier / Langsung)"],
    [
      "Cabang Basis Harga",
      d.cabangHargaNama ? `Cabang ${d.cabangHargaNama}` : "Pusat / Tanpa Ongkir",
    ],
    ["Tanggal Surat", d.tanggal],
    [
      "Skema Pajak (PPN)",
      d.pajakPersen > 0 ? `Include PPN ${d.pajakPersen}%` : "Non-PPN (0%)",
    ],
    ["Jumlah Item", `${d.jumlahItem} barang`],
    [
      "Jadwal Sales Aktif",
      d.jadwalSalesAktif
        ? `${d.jadwalSalesAktif.nomorKunjungan} (${d.jadwalSalesAktif.salesNama})`
        : "Tidak sedang dipegang sales",
    ],
  ];

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header Atas (Identik pola Detail Surat Jalan) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/penawaran"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={14} /> Kembali ke Daftar Surat Penawaran
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">
            <span className="font-mono">{d.nomorSurat}</span>
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge
              level={
                d.status === "DEAL"
                  ? "HIJAU"
                  : d.status === "BATAL"
                    ? "MERAH"
                    : "KUNING"
              }
            >
              {d.status}
            </Badge>
            {d.riwayatPerubahan.length > 0 && (
              <Badge level="BIRU">
                {d.riwayatPerubahan.length}x Perubahan Harga / CRN
              </Badge>
            )}
            {isSuperAdmin && d.status !== "BATAL" && d.isRugiAktual && (
              <Badge level="MERAH">HPP Naik (Margin Negatif)</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/penawaran/${d.id}/edit`}>
            <Button variant="outline">
              <Pencil size={15} /> Edit Penawaran
            </Button>
          </Link>
          <a
            href={`/api/penawaran/${d.id}/pdf`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button>
              <Printer size={15} /> Cetak PDF SPH
            </Button>
          </a>
        </div>
      </div>

      {/* Ringkasan Angka Keuangan */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Grand Total (PDF)</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900">
            {formatRupiah(d.grandTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {d.pajakPersen > 0
              ? `DPP ${formatRupiah(d.subtotal)} + PPN ${formatRupiah(d.nominalPajak)}`
              : "Non-PPN"}
          </div>
        </div>

        <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4">
          <div className="text-xs font-medium text-purple-800">Total CRN</div>
          <div className="mt-1 font-mono text-lg font-bold text-purple-950">
            {formatRupiah(d.totalCrnSemua)}
          </div>
          <div className="mt-0.5 text-[11px] text-purple-700">
            Dana titipan / CRN seluruh item
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Ongkir &amp; Kemasan</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900">
            {formatRupiah(toMoney(d.totalOngkirSemua + d.totalKemasanSemua))}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Ongkir {formatRupiah(d.totalOngkirSemua)} · Kemasan{" "}
            {formatRupiah(d.totalKemasanSemua)}
          </div>
        </div>

        {isSuperAdmin && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Modal HPP</div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900">
                {formatRupiah(d.totalModalHppTerbaru)}
              </div>
              {d.totalModalHppTerbaru !== d.totalModalHpp ? (
                <div className="mt-0.5 text-[11px] text-amber-700">
                  Saat buat: {formatRupiah(d.totalModalHpp)}
                </div>
              ) : (
                <div className="mt-0.5 text-[11px] text-slate-400">
                  HPP masih sama dgn saat buat
                </div>
              )}
            </div>

            <div
              className={cn(
                "rounded-xl border p-4",
                d.estimasiLabaAktual <= 0
                  ? "border-red-300 bg-red-50"
                  : "border-emerald-200 bg-emerald-50/60"
              )}
            >
              <div className="flex items-center gap-1 text-xs font-medium text-slate-700">
                <Lock size={11} /> Estimasi Laba Bersih
              </div>
              <div
                className={cn(
                  "mt-1 font-mono text-lg font-bold",
                  d.estimasiLabaAktual <= 0
                    ? "text-red-700"
                    : "text-emerald-800"
                )}
              >
                {d.estimasiLabaAktual >= 0 ? "+" : ""}
                {formatRupiah(d.estimasiLabaAktual)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Di luar CRN · Basis HPP terbaru
              </div>
            </div>
          </>
        )}
      </section>

      {/* Informasi Surat Penawaran + Quick Update Status/Sales/PIC */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
            Informasi Surat Penawaran
          </h2>
          <dl className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
            {infoUtama.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 text-sm">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
          {d.catatan && (
            <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">Catatan:</span>{" "}
              {d.catatan}
            </p>
          )}
        </div>

        {/* Panel Quick Update Status / Sales / PIC */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
            Update Cepat Status &amp; PIC
          </h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Status SPH
              </label>
              <select
                value={quickStatus}
                onChange={(e) =>
                  setQuickStatus(e.target.value as "DRAFT" | "DEAL" | "BATAL")
                }
                className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="DEAL">DEAL</option>
                <option value="BATAL">BATAL</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Nama Sales
              </label>
              <input
                type="text"
                value={quickSales}
                onChange={(e) => setQuickSales(e.target.value)}
                placeholder="Nama sales..."
                className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                PIC Customer
              </label>
              <input
                type="text"
                value={quickPic}
                onChange={(e) => setQuickPic(e.target.value)}
                placeholder="Nama PIC..."
                className="h-9 w-full rounded-lg border border-slate-300 px-2.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {pesanSukses && (
              <div className="flex items-start gap-1.5 rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-800">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                <span>{pesanSukses}</span>
              </div>
            )}
            {pesanError && (
              <div className="flex items-start gap-1.5 rounded-lg bg-red-50 p-2 text-[11px] text-red-700">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{pesanError}</span>
              </div>
            )}

            <Button
              type="button"
              size="sm"
              disabled={pending}
              onClick={simpanQuickMeta}
              className="w-full"
            >
              <Save size={14} />
              {pending ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </div>
      </section>

      {/* Tabel Rincian Item & Kalkulasi Lengkap */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Rincian Barang &amp; Kalkulasi ({d.items.length} item)
          </h2>
          {isSuperAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              <Lock size={11} /> Mode Internal Super Admin (HPP, Markup &amp; CRN)
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5 text-center">No</th>
                <th className="px-3 py-2.5">Barang</th>
                <th className="px-3 py-2.5 text-center">Qty</th>
                {isSuperAdmin && (
                  <>
                    <th className="px-3 py-2.5 text-right">HPP Modal</th>
                    <th className="px-3 py-2.5 text-right">Markup</th>
                    <th className="px-3 py-2.5 text-right">Harga Non-CRN</th>
                  </>
                )}
                <th className="px-3 py-2.5 text-right">Ongkir / Kemasan</th>
                <th className="px-3 py-2.5 text-right">CRN / Unit</th>
                <th className="px-3 py-2.5 text-right">
                  Harga Satuan{d.pajakPersen > 0 ? " (PDF)" : ""}
                </th>
                <th className="px-3 py-2.5 text-right">
                  Total Baris{d.pajakPersen > 0 ? " (PDF)" : ""}
                </th>
                {isSuperAdmin && (
                  <th className="px-3 py-2.5 text-right">Laba Aktual</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {d.items.map((it, idx) => {
                const hargaSatuanPdf = toMoney(it.hargaSatuanAkhir * ppnMult);
                const totalBarisPdf = toMoney(it.hargaJualFinal * ppnMult);
                const hargaNonCrnDpp = Math.max(
                  0,
                  toMoney(it.hargaSatuanAkhir - it.crnPerUnit)
                );

                return (
                  <tr
                    key={it.id}
                    className={cn(
                      "align-top hover:bg-slate-50/70",
                      isSuperAdmin && it.marginAktualTotal <= 0 && "bg-red-50/40"
                    )}
                  >
                    <td className="px-3 py-3 text-center font-mono text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">
                        {it.namaBarang}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-mono">{it.kodeBarang}</span>
                        <span>·</span>
                        <span>{it.tipeBarang}</span>
                        {it.namaAlias && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                            Alias PDF: {it.namaAlias}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center font-mono font-semibold text-slate-800">
                      {it.qty.toLocaleString("id-ID")} {it.satuan}
                    </td>

                    {isSuperAdmin && (
                      <>
                        <td className="px-3 py-3 text-right font-mono">
                          <div className="font-semibold text-slate-900">
                            {formatRupiah(it.hppTerbaru)}
                          </div>
                          {it.selisihHpp !== 0 && (
                            <div
                              className={cn(
                                "text-[10px]",
                                it.selisihHpp > 0
                                  ? "font-semibold text-red-600"
                                  : "text-emerald-700"
                              )}
                            >
                              Snap: {formatRupiah(it.hppSnapshot)} (
                              {it.selisihHpp > 0 ? "+" : ""}
                              {formatRupiah(it.selisihHpp)})
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-indigo-700">
                          {Number(it.markupPersen).toLocaleString("id-ID", {
                            maximumFractionDigits: 2,
                          })}
                          %
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800">
                          {formatRupiah(hargaNonCrnDpp)}
                        </td>
                      </>
                    )}

                    <td className="px-3 py-3 text-right font-mono text-slate-600">
                      <div>
                        {it.ongkirPerSatuan > 0
                          ? `Ongkir ${formatRupiah(it.ongkirPerSatuan)}/${it.satuan}`
                          : "Ongkir Rp 0"}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {it.kemasanDariKita
                          ? `${it.namaKemasan || "Kemasan"}: ${formatRupiah(it.totalBiayaKemasan)}`
                          : "Tanpa kemasan"}
                      </div>
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      <div className="font-semibold text-purple-800">
                        {formatRupiah(it.crnPerUnit)}
                      </div>
                      {it.totalCrn > 0 && (
                        <div className="text-[10px] text-purple-600">
                          Total: {formatRupiah(it.totalCrn)}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      <div className="font-bold text-slate-900">
                        {formatRupiah(hargaSatuanPdf)}
                      </div>
                      {d.pajakPersen > 0 && (
                        <div className="text-[10px] text-slate-400">
                          DPP: {formatRupiah(it.hargaSatuanAkhir)}
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-3 text-right font-mono">
                      <div className="font-bold text-slate-900">
                        {formatRupiah(totalBarisPdf)}
                      </div>
                      {d.pajakPersen > 0 && (
                        <div className="text-[10px] text-slate-400">
                          DPP: {formatRupiah(it.hargaJualFinal)}
                        </div>
                      )}
                    </td>

                    {isSuperAdmin && (
                      <td className="px-3 py-3 text-right font-mono">
                        <span
                          className={cn(
                            "font-bold",
                            it.marginAktualTotal <= 0
                              ? "text-red-700"
                              : "text-emerald-700"
                          )}
                        >
                          {it.marginAktualTotal >= 0 ? "+" : ""}
                          {formatRupiah(it.marginAktualTotal)}
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* RIWAYAT PERUBAHAN HARGA & CRN SURAT PENAWARAN */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History size={16} className="text-indigo-700" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
              Riwayat Perubahan Harga &amp; CRN Surat Penawaran (
              {d.riwayatPerubahan.length})
            </h2>
          </div>
          {d.riwayatPerubahan.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              <AlertTriangle size={12} /> Surat penawaran ini pernah mengalami penyesuaian harga
            </span>
          )}
        </div>

        {d.riwayatPerubahan.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-400">
            Belum ada riwayat perubahan harga atau CRN sejak Surat Penawaran ini diterbitkan.
          </div>
        ) : (
          <div className="space-y-3">
            {d.riwayatPerubahan.map((h) => {
              const selisihPdf = toMoney(h.hargaPdfSesudah - h.hargaPdfSebelum);
              const selisihCrn = toMoney(h.crnSesudah - h.crnSebelum);
              return (
                <div
                  key={h.id}
                  className="rounded-xl border border-indigo-200/80 bg-indigo-50/30 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                          h.sumber === "VERIFIKASI_NEGO"
                            ? "bg-orange-100 text-orange-800"
                            : "bg-slate-200 text-slate-800"
                        )}
                      >
                        {h.sumber === "VERIFIKASI_NEGO"
                          ? `Verifikasi Nego${h.nomorKunjungan ? ` · ${h.nomorKunjungan}` : ""}`
                          : "Edit Manual SPH"}
                      </span>
                      <span className="font-bold text-slate-900">
                        {h.namaBarang}{" "}
                        <span className="font-normal text-slate-500">
                          ({h.qty.toLocaleString("id-ID")} {h.satuan})
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Diubah oleh <b className="text-slate-700">{h.diubahOlehNama}</b> ·{" "}
                      {h.createdAtLabel}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Harga PDF Customer */}
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        Harga ke Customer{d.pajakPersen > 0 ? " (Incl. PPN)" : ""}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                        <span className="text-slate-500 line-through">
                          {formatRupiah(h.hargaPdfSebelum)}
                        </span>
                        <ArrowRight size={12} className="text-slate-400" />
                        <span className="font-bold text-slate-900">
                          {formatRupiah(h.hargaPdfSesudah)}
                        </span>
                      </div>
                      <div
                        className={cn(
                          "mt-0.5 font-mono text-[10px] font-semibold",
                          selisihPdf < 0
                            ? "text-amber-700"
                            : selisihPdf > 0
                              ? "text-emerald-700"
                              : "text-slate-400"
                        )}
                      >
                        {selisihPdf === 0
                          ? "Tetap"
                          : `${selisihPdf > 0 ? "+" : ""}${formatRupiah(selisihPdf)}/${h.satuan}`}
                      </div>
                    </div>

                    {/* Harga Setelah Markup (Non-CRN) */}
                    {isSuperAdmin && (
                      <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">
                          Harga Jual (Setelah Markup)
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                          <span className="text-slate-500 line-through">
                            {formatRupiah(h.hargaNonCrnSebelum)}
                          </span>
                          <ArrowRight size={12} className="text-slate-400" />
                          <span className="font-bold text-indigo-800">
                            {formatRupiah(h.hargaNonCrnSesudah)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          Basis DPP sebelum PPN &amp; CRN
                        </div>
                      </div>
                    )}

                    {/* CRN */}
                    <div className="rounded-lg border border-purple-200 bg-white p-2.5">
                      <div className="text-[10px] font-semibold uppercase text-purple-600">
                        CRN / Satuan
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                        <span className="text-slate-500 line-through">
                          {formatRupiah(h.crnSebelum)}
                        </span>
                        <ArrowRight size={12} className="text-slate-400" />
                        <span className="font-bold text-purple-900">
                          {formatRupiah(h.crnSesudah)}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-purple-700">
                        {selisihCrn === 0
                          ? "CRN tetap"
                          : `${selisihCrn > 0 ? "+" : ""}${formatRupiah(selisihCrn)}/${h.satuan}`}
                      </div>
                    </div>

                    {/* Markup % */}
                    {isSuperAdmin && (
                      <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                        <div className="text-[10px] font-semibold uppercase text-slate-400">
                          Perubahan Markup (%)
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1 font-mono text-xs">
                          <span className="text-slate-500">
                            {h.markupPersenSebelum.toLocaleString("id-ID", {
                              maximumFractionDigits: 1,
                            })}
                            %
                          </span>
                          <ArrowRight size={12} className="text-slate-400" />
                          <span className="font-bold text-emerald-700">
                            {h.markupPersenSesudah.toLocaleString("id-ID", {
                              maximumFractionDigits: 1,
                            })}
                            %
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          Persentase markup efektif
                        </div>
                      </div>
                    )}
                  </div>

                  {h.catatan && (
                    <div className="mt-2.5 rounded-lg bg-white px-3 py-1.5 text-[11px] text-slate-600">
                      <b>Catatan:</b> {h.catatan}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Riwayat Kunjungan Sales Terkait SPH Ini */}
      {d.kunjunganTerkait.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Briefcase size={16} className="text-orange-600" />
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                Riwayat Kunjungan Sales Terkait ({d.kunjunganTerkait.length})
              </h2>
            </div>
            <Link
              href="/kunjungan-sales"
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Buka Monitoring Sales →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">No. Kunjungan</th>
                  <th className="px-3 py-2">Sales</th>
                  <th className="px-3 py-2">Tanggal</th>
                  <th className="px-3 py-2">Check-in</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Keputusan / Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.kunjunganTerkait.map((k) => (
                  <tr key={k.id}>
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                      {k.nomorKunjungan}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">
                      {k.salesNama}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {k.tanggalJadwal}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-600">
                      {k.checkinAtLabel ?? "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge
                        level={
                          k.status === "SELESAI" ||
                          k.status === "NEGO_DISETUJUI"
                            ? "HIJAU"
                            : k.status === "DIBATALKAN" ||
                                k.status === "NEGO_DITOLAK"
                              ? "MERAH"
                              : "KUNING"
                        }
                      >
                        {STATUS_KUNJUNGAN_TEXT[k.status] ?? k.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {k.catatanVerifikasi ? (
                        <div>
                          {k.verifikatorNama && (
                            <span className="font-semibold text-slate-800">
                              {k.verifikatorNama}:{" "}
                            </span>
                          )}
                          {k.catatanVerifikasi}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
