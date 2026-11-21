"use client";

import { useMemo, useState } from "react";
import { Printer, Percent, Search } from "lucide-react";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import type { KatalogHargaItemDTO } from "../queries";

export function KatalogHargaView({
  items,
}: {
  items: KatalogHargaItemDTO[];
}) {
  const [globalMargin, setGlobalMargin] = useState<number>(10);
  const [ppnPersen, setPpnPersen] = useState<number>(11);
  const [cari, setCari] = useState<string>("");

  const marginEfektif = Math.max(0, Number(globalMargin) || 0);
  const ppnEfektif = Math.max(0, Number(ppnPersen) || 0);

  const rowsSimulasi = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return items
      .filter(
        (it) =>
          !q ||
          it.kode.toLowerCase().includes(q) ||
          it.nama.toLowerCase().includes(q) ||
          it.kategori.toLowerCase().includes(q)
      )
      .map((it) => {
        const hargaExclPpn = toMoney(it.hppAsli * (1 + marginEfektif / 100));
        const hargaInclPpn = toMoney(hargaExclPpn * (1 + ppnEfektif / 100));
        return {
          ...it,
          hargaExclPpn,
          hargaInclPpn,
        };
      });
  }, [items, marginEfektif, ppnEfektif, cari]);

  const pdfUrl = `/api/katalog/pdf?margin=${encodeURIComponent(
    String(marginEfektif)
  )}&ppn=${encodeURIComponent(String(ppnEfektif))}`;

  return (
    <div className="space-y-5">
      {/* Control Panel Atas: Global Margin (%), Input Dinamis PPN (%), & Tombol Cetak PDF */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end gap-4">
          {/* Input Global Margin (%) */}
          <div className="w-44">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Global Margin (%)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min={0}
                value={globalMargin}
                onChange={(e) => setGlobalMargin(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-9 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <Percent
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          {/* Input Number Dinamis PPN (%) */}
          <div className="w-40">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              PPN (%)
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.5"
                min={0}
                max={100}
                value={ppnPersen}
                onChange={(e) => setPpnPersen(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-9 font-mono text-sm font-bold text-blue-700 focus:border-slate-900 focus:outline-none"
              />
              <Percent
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          {/* Search cepat */}
          <div className="w-full sm:w-64">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Cari Nama / Kode Barang
            </label>
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Ketik nama atau kode..."
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-xs focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Tombol Cetak Katalog PDF */}
        <a
          href={pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <Printer size={16} />
          Cetak Katalog PDF (Dual Pricing)
        </a>
      </div>

      {/* Tabel Simulasi Katalog Harga (Dual Pricing) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
          <span>
            Menampilkan <strong>{rowsSimulasi.length}</strong> barang Aktif
            (Produk Racikan &amp; Bahan Murni)
          </span>
          <span className="font-mono">
            Margin: +{marginEfektif}% · Pembanding PPN: +{ppnEfektif}%
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3 text-center">Kategori</th>
                <th className="px-4 py-3 text-center">Satuan</th>
                <th className="px-4 py-3 text-right">
                  HPP Asli (Internal)
                </th>
                <th className="px-4 py-3 text-right">
                  Harga Jual (Excl. PPN)
                </th>
                <th className="px-4 py-3 text-right">
                  Harga Jual (Incl. PPN {ppnEfektif}%)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rowsSimulasi.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                    {r.kode}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {r.nama}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        r.kategori === "Produk Racikan"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {r.kategori}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                    {r.satuan}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                    {formatRupiah(r.hppAsli)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-800">
                    {formatRupiah(r.hargaExclPpn)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-emerald-700">
                    {formatRupiah(r.hargaInclPpn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
