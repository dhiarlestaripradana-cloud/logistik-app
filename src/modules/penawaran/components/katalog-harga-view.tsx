"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Printer,
  Percent,
  Search,
  Lock,
  CheckCircle2,
  AlertCircle,
  MapPin,
} from "lucide-react";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { simpanPengaturanKatalog } from "../actions";
import type {
  KatalogHargaItemDTO,
  KatalogHargaLockedItemDTO,
  PengaturanKatalogDTO,
} from "../queries";

type SuperAdminCabang = {
  id: string;
  kode: string;
  nama: string;
  tambahanOngkirPerSatuan: number;
};

type LockedAdminCabang = {
  id: string;
  kode: string;
  nama: string;
};

type Props =
  | {
      mode: "super_admin";
      items: KatalogHargaItemDTO[];
      initialConfig: PengaturanKatalogDTO;
      cabangs: SuperAdminCabang[];
    }
  | {
      mode: "locked_admin";
      cabangs: LockedAdminCabang[];
      lockedItemsByCabang: Record<string, KatalogHargaLockedItemDTO[]>;
    };

export function KatalogHargaView(props: Props) {
  const router = useRouter();
  const isSuperAdmin = props.mode === "super_admin";

  const firstCabangId = props.cabangs[0]?.id ?? "";
  const [selectedCabangId, setSelectedCabangId] = useState<string>(firstCabangId);

  const [globalMarginStr, setGlobalMarginStr] = useState<string>(
    isSuperAdmin ? String(props.initialConfig.globalMarginPersen) : "0"
  );
  const [ppnPersenStr, setPpnPersenStr] = useState<string>(
    isSuperAdmin ? String(props.initialConfig.ppnPersen) : "0"
  );
  const [ongkirByCabang, setOngkirByCabang] = useState<Record<string, string>>(
    () => {
      if (props.mode !== "super_admin") return {};
      const m: Record<string, string> = {};
      for (const c of props.cabangs) {
        m[c.id] = String(c.tambahanOngkirPerSatuan);
      }
      return m;
    }
  );
  const [cari, setCari] = useState<string>("");

  const [saving, startSaving] = useTransition();
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  const parseDecimal = (v: string) => {
    const num = Number(v.replace(",", "."));
    return Number.isFinite(num) ? Math.max(0, num) : 0;
  };
  const marginEfektif = parseDecimal(globalMarginStr);
  const ppnEfektif = Math.min(100, parseDecimal(ppnPersenStr));
  const ongkirEfektif = toMoney(
    parseDecimal(ongkirByCabang[selectedCabangId] ?? "0")
  );

  const selectedCabang = useMemo(
    () =>
      props.cabangs.find((c) => c.id === selectedCabangId) ??
      props.cabangs[0] ??
      null,
    [props.cabangs, selectedCabangId]
  );

  const rowsSuperAdmin = useMemo(() => {
    if (props.mode !== "super_admin") return [];
    const q = cari.trim().toLowerCase();
    return props.items
      .filter(
        (it) =>
          !q ||
          it.kode.toLowerCase().includes(q) ||
          it.nama.toLowerCase().includes(q) ||
          it.kategori.toLowerCase().includes(q)
      )
      .map((it) => {
        const hargaExclPpn = toMoney(
          it.hppAsli * (1 + marginEfektif / 100) + ongkirEfektif
        );
        const hargaInclPpn = toMoney(hargaExclPpn * (1 + ppnEfektif / 100));
        return {
          ...it,
          hargaExclPpn,
          hargaInclPpn,
        };
      });
  }, [props, marginEfektif, ppnEfektif, ongkirEfektif, cari]);

  const rowsLockedAdmin = useMemo(() => {
    if (props.mode !== "locked_admin") return [];
    const list = props.lockedItemsByCabang[selectedCabangId] ?? [];
    const q = cari.trim().toLowerCase();
    return list.filter(
      (it) =>
        !q ||
        it.kode.toLowerCase().includes(q) ||
        it.nama.toLowerCase().includes(q) ||
        it.kategori.toLowerCase().includes(q)
    );
  }, [props, selectedCabangId, cari]);

  const handleSimpanKunci = () => {
    setPesanError(null);
    setPesanSukses(null);
    startSaving(async () => {
      const res = await simpanPengaturanKatalog({
        globalMarginPersen: marginEfektif,
        ppnPersen: ppnEfektif,
        cabangId: selectedCabangId || undefined,
        tambahanOngkirPerSatuan: ongkirEfektif,
      });
      if (!res.success) {
        setPesanError(res.error ?? "Gagal menyimpan pengaturan katalog.");
        return;
      }
      setPesanSukses(
        `Berhasil dikunci untuk Admin Penawaran: Margin ${marginEfektif}% · PPN ${ppnEfektif}%` +
          (selectedCabang
            ? ` · Ongkir ${selectedCabang.nama} ${formatRupiah(ongkirEfektif)}/satuan.`
            : ".")
      );
      router.refresh();
    });
  };

  if (props.mode === "locked_admin") {
    const pdfAdminUrl = selectedCabangId
      ? `/api/katalog/pdf?cabangId=${encodeURIComponent(selectedCabangId)}`
      : "/api/katalog/pdf";

    return (
      <div className="space-y-5">
        {/* Control Panel Admin Penawaran: Pilih Wilayah Cabang, Search & Cetak PDF */}
        <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end gap-4">
            {props.cabangs.length > 1 && (
              <div className="w-52">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Wilayah / Cabang Harga
                </label>
                <div className="relative">
                  <MapPin
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <select
                    value={selectedCabangId}
                    onChange={(e) => setSelectedCabangId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    {props.cabangs.map((c) => (
                      <option key={c.id} value={c.id}>
                        Cabang {c.nama} ({c.kode})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="w-full sm:w-72">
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

          <a
            href={pdfAdminUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Printer size={16} />
            Cetak Katalog PDF
            {selectedCabang ? ` (${selectedCabang.nama})` : ""}
          </a>
        </div>

        {/* Tabel Katalog Bersih (Tanpa Kategori, HPP Asli, Margin %, PPN %, maupun Ongkir) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
            <span>
              Menampilkan <strong>{rowsLockedAdmin.length}</strong> barang Aktif
            </span>
            {selectedCabang && (
              <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 font-semibold text-slate-700">
                Harga Wilayah: {selectedCabang.nama}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3 text-center">Satuan</th>
                  <th className="px-4 py-3 text-right">
                    Harga Jual (Excl. PPN)
                  </th>
                  <th className="px-4 py-3 text-right">
                    Harga Jual (Incl. PPN)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rowsLockedAdmin.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                      {r.kode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.nama}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                      {r.satuan}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900">
                      {formatRupiah(r.hargaExclPpn)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-emerald-700">
                      {formatRupiah(r.hargaInclPpn)}
                    </td>
                  </tr>
                ))}

                {rowsLockedAdmin.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-slate-400"
                    >
                      Tidak ada barang aktif yang cocok dengan pencarian Anda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MODE SUPER ADMIN (FULL SIMULASI + KUNCI HARGA PER CABANG) ====================
  const savedCabangOngkir =
    props.cabangs.find((c) => c.id === selectedCabangId)
      ?.tambahanOngkirPerSatuan ?? 0;

  const hasUnsavedChange =
    marginEfektif !== props.initialConfig.globalMarginPersen ||
    ppnEfektif !== props.initialConfig.ppnPersen ||
    ongkirEfektif !== savedCabangOngkir;

  const pdfUrl = `/api/katalog/pdf?cabangId=${encodeURIComponent(
    selectedCabangId
  )}&margin=${encodeURIComponent(String(marginEfektif))}&ppn=${encodeURIComponent(
    String(ppnEfektif)
  )}&ongkir=${encodeURIComponent(String(ongkirEfektif))}`;

  return (
    <div className="space-y-5">
      {/* Control Panel Atas: Cabang, Global Margin (%), PPN (%), Ongkir Cabang (Rp/Satuan), Simpan & Cetak */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-3">
            {/* Pilih Cabang */}
            <div className="w-44">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Wilayah / Cabang
              </label>
              <select
                value={selectedCabangId}
                onChange={(e) => {
                  setSelectedCabangId(e.target.value);
                  setPesanSukses(null);
                  setPesanError(null);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {props.cabangs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama} ({c.kode})
                  </option>
                ))}
              </select>
            </div>

            {/* Input Global Margin (%) */}
            <div className="w-36">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Global Margin (%)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  value={globalMarginStr}
                  placeholder="0"
                  onChange={(e) => {
                    const cleaned = e.target.value
                      .replace(",", ".")
                      .replace(/[^0-9.]/g, "")
                      .replace(/(\..*)\./g, "$1");
                    setGlobalMarginStr(cleaned);
                    setPesanSukses(null);
                  }}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-9 font-mono text-sm font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <Percent
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* Input Number Dinamis PPN (%) */}
            <div className="w-32">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                PPN (%)
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="decimal"
                  value={ppnPersenStr}
                  placeholder="0"
                  onChange={(e) => {
                    const cleaned = e.target.value
                      .replace(",", ".")
                      .replace(/[^0-9.]/g, "")
                      .replace(/(\..*)\./g, "$1");
                    setPpnPersenStr(cleaned);
                    setPesanSukses(null);
                  }}
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-9 font-mono text-sm font-bold text-blue-700 focus:border-slate-900 focus:outline-none"
                />
                <Percent
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* Input Tambahan Ongkir Cabang (Rp / Satuan) */}
            <div className="w-48">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Ongkir {selectedCabang?.nama ?? "Cabang"} (Rp/Satuan)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={ongkirByCabang[selectedCabangId] ?? ""}
                placeholder="0"
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9]/g, "");
                  setOngkirByCabang((prev) => ({
                    ...prev,
                    [selectedCabangId]: cleaned,
                  }));
                  setPesanSukses(null);
                }}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-bold text-amber-700 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {/* Search cepat */}
            <div className="w-full sm:w-56">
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

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={handleSimpanKunci}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60",
                hasUnsavedChange
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              )}
            >
              <Lock size={15} />
              {saving ? "Menyimpan..." : "Simpan & Kunci untuk Admin"}
            </button>

            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Printer size={16} />
              Cetak Katalog PDF
              {selectedCabang ? ` (${selectedCabang.nama})` : ""}
            </a>
          </div>
        </div>

        {/* Status Harga Terkunci saat ini */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
              <Lock size={11} />
              Terkunci di Admin: Margin {props.initialConfig.globalMarginPersen}%
              · PPN {props.initialConfig.ppnPersen}%
              {selectedCabang &&
                ` · Ongkir ${selectedCabang.nama} +${formatRupiah(savedCabangOngkir)}/satuan`}
            </span>
            {props.initialConfig.updatedByNama &&
              props.initialConfig.updatedAtLabel && (
                <span className="text-slate-400">
                  Terakhir dikunci oleh {props.initialConfig.updatedByNama} (
                  {props.initialConfig.updatedAtLabel})
                </span>
              )}
          </div>
          {hasUnsavedChange && (
            <span className="font-medium text-amber-700">
              Perubahan simulasi belum disimpan — klik &ldquo;Simpan &amp; Kunci
              untuk Admin&rdquo; agar berlaku di Admin Penawaran.
            </span>
          )}
        </div>

        {pesanSukses && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 size={15} />
            {pesanSukses}
          </div>
        )}
        {pesanError && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            <AlertCircle size={15} />
            {pesanError}
          </div>
        )}
      </div>

      {/* Tabel Simulasi Katalog Harga (Dual Pricing — Super Admin) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
          <span>
            Menampilkan <strong>{rowsSuperAdmin.length}</strong> barang Aktif
            (Produk Racikan &amp; Bahan Murni)
          </span>
          <span className="font-mono">
            {selectedCabang ? `Cabang ${selectedCabang.nama} · ` : ""}
            Margin: +{marginEfektif}% · Ongkir: +{formatRupiah(ongkirEfektif)}/satuan
            · Pembanding PPN: +{ppnEfektif}%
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
                <th className="px-4 py-3 text-right">HPP Asli (Internal)</th>
                <th className="px-4 py-3 text-right">Harga Jual (Excl. PPN)</th>
                <th className="px-4 py-3 text-right">
                  Harga Jual (Incl. PPN {ppnEfektif}%)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rowsSuperAdmin.map((r) => (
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
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900">
                    {formatRupiah(r.hargaExclPpn)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-sm font-bold text-emerald-700">
                    {formatRupiah(r.hargaInclPpn)}
                  </td>
                </tr>
              ))}

              {rowsSuperAdmin.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-400"
                  >
                    Tidak ada barang aktif yang cocok dengan pencarian Anda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
