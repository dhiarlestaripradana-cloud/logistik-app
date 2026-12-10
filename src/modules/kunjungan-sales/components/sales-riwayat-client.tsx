"use client";

import { useMemo, useState } from "react";
import { Camera, FileText, MapPin, Search, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import type { KunjunganSalesDTO } from "../queries";
import {
  KATEGORI_LABEL,
  STATUS_KUNJUNGAN_LABEL,
  type KategoriKunjungan,
} from "../schema";

export function SalesRiwayatClient({
  riwayat,
}: {
  riwayat: KunjunganSalesDTO[];
}) {
  const [activeKategori, setActiveKategori] = useState<KategoriKunjungan>(() => {
    if (riwayat.some((k) => k.kategori === "VISIT")) return "VISIT";
    if (riwayat.some((k) => k.kategori === "TRIAL")) return "TRIAL";
    if (riwayat.some((k) => k.kategori === "PENAWARAN")) return "PENAWARAN";
    return "VISIT";
  });
  const [cari, setCari] = useState("");
  const [fotoModal, setFotoModal] = useState<{ url: string; title: string } | null>(
    null
  );

  const countByKategori = useMemo(
    () => ({
      VISIT: riwayat.filter((k) => k.kategori === "VISIT").length,
      TRIAL: riwayat.filter((k) => k.kategori === "TRIAL").length,
      PENAWARAN: riwayat.filter((k) => k.kategori === "PENAWARAN").length,
    }),
    [riwayat]
  );

  const pendingByKategori = useMemo(
    () => ({
      VISIT: riwayat.filter(
        (k) =>
          k.kategori === "VISIT" &&
          k.status === "MENUNGGU_VERIFIKASI_BATAL"
      ).length,
      TRIAL: riwayat.filter(
        (k) =>
          k.kategori === "TRIAL" &&
          k.status === "MENUNGGU_VERIFIKASI_BATAL"
      ).length,
      PENAWARAN: riwayat.filter(
        (k) =>
          k.kategori === "PENAWARAN" &&
          (k.status === "MENUNGGU_VERIFIKASI_NEGO" ||
            k.status === "MENUNGGU_VERIFIKASI_BATAL")
      ).length,
    }),
    [riwayat]
  );

  const listTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return riwayat.filter((k) => {
      if (k.kategori !== activeKategori) return false;
      if (!q) return true;
      return (
        k.customerNama.toLowerCase().includes(q) ||
        k.nomorKunjungan.toLowerCase().includes(q) ||
        (k.nomorPenawaran ?? "").toLowerCase().includes(q)
      );
    });
  }, [riwayat, activeKategori, cari]);

  const tabMeta: Array<{
    key: KategoriKunjungan;
    label: string;
    activeCls: string;
    badgeActiveCls: string;
    badgeIdleCls: string;
  }> = [
    {
      key: "VISIT",
      label: "Visit",
      activeCls: "bg-blue-700 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-blue-100 text-blue-800",
    },
    {
      key: "TRIAL",
      label: "Trial",
      activeCls: "bg-purple-700 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-purple-100 text-purple-800",
    },
    {
      key: "PENAWARAN",
      label: "Penawaran",
      activeCls: "bg-orange-600 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-orange-100 text-orange-800",
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-slate-900">
          Riwayat &amp; Status Nego
        </h1>
        <p className="text-xs text-slate-500">
          Pantau hasil kunjungan selesai dan keputusan verifikasi nego dari Super Admin.
        </p>
      </div>

      {/* Sub-tab pemisah 3 kategori (Visit / Trial / Penawaran) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        {tabMeta.map((t) => {
          const isActive = activeKategori === t.key;
          const cnt = countByKategori[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveKategori(t.key)}
              className={cn(
                "relative flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition active:scale-[0.98]",
                isActive ? t.activeCls : "text-slate-600 hover:bg-slate-50"
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none",
                  isActive
                    ? t.badgeActiveCls
                    : cnt > 0
                      ? t.badgeIdleCls
                      : "bg-slate-100 text-slate-400"
                )}
              >
                {cnt}
              </span>
              {pendingByKategori[t.key] > 0 && !isActive && (
                <span
                  title={`${pendingByKategori[t.key]} menunggu verifikasi Super Admin`}
                  className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Pencarian cepat customer / nomor kunjungan */}
      {countByKategori[activeKategori] > 0 && (
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder={`Cari customer di riwayat ${KATEGORI_LABEL[activeKategori]}...`}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      )}

      {listTampil.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          {cari.trim()
            ? `Tidak ditemukan riwayat ${KATEGORI_LABEL[activeKategori]} untuk "${cari.trim()}".`
            : `Belum ada riwayat ${KATEGORI_LABEL[activeKategori]} yang selesai.`}
        </div>
      ) : (
        <div className="space-y-3">
          {listTampil.map((k) => (
            <div
              key={k.id}
              className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-slate-500">
                    {k.nomorKunjungan}
                  </span>
                  {k.sumber === "DADAKAN" && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Dadakan
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                    k.status === "SELESAI" || k.status === "NEGO_DISETUJUI"
                      ? "bg-emerald-100 text-emerald-800"
                      : k.status === "MENUNGGU_VERIFIKASI_NEGO" ||
                          k.status === "MENUNGGU_VERIFIKASI_BATAL" ||
                          k.status === "MENUNGGU_VERIFIKASI_CUSTOMER"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-700"
                  )}
                >
                  {STATUS_KUNJUNGAN_LABEL[k.status] ?? k.status}
                </span>
              </div>

              <div>
                <div className="text-base font-bold text-slate-900">
                  {k.customerNama}
                </div>
                <div className="text-xs text-slate-500">
                  {k.checkinAtLabel ?? k.tanggalJadwal}
                </div>
              </div>

              {k.trialItems.length > 0 && (
                <div className="rounded-xl bg-purple-50 px-3 py-2 text-xs text-purple-900">
                  <div className="font-bold">Barang Trial:</div>
                  {k.trialItems.map((t) => (
                    <div key={t.id}>
                      • {t.namaBarang} — {t.qty} {t.satuan}
                    </div>
                  ))}
                </div>
              )}

              {k.negoItems.length > 0 && (
                <div className="rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-950">
                  <div className="font-bold">
                    Negosiasi {k.nomorPenawaran ?? ""}:
                  </div>
                  {k.negoItems.map((n) => (
                    <div key={n.id} className="mt-0.5">
                      • {n.namaBarang}: Ajuan{" "}
                      <strong>{formatRupiah(n.hargaNegoPerSatuan)}</strong>
                      {n.hargaDisetujuiSatuan !== null && (
                        <span className="ml-1 font-bold text-emerald-700">
                          → ACC {formatRupiah(n.hargaDisetujuiSatuan)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {k.alasanBatal && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                  <div className="font-bold">
                    Alasan Pengajuan Batal
                    {k.diajukanBatalAtLabel ? ` (${k.diajukanBatalAtLabel})` : ""}:
                  </div>
                  <div className="mt-0.5">{k.alasanBatal}</div>
                </div>
              )}

              {k.catatanVerifikasi && (
                <div
                  className={cn(
                    "rounded-xl px-3 py-2 text-xs font-medium",
                    k.status === "NEGO_DISETUJUI"
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-red-50 text-red-800"
                  )}
                >
                  <strong>Catatan Super Admin:</strong> {k.catatanVerifikasi}
                </div>
              )}

              {k.keteranganHasil && (
                <p className="text-xs text-slate-600">{k.keteranganHasil}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {k.fotoBuktiBatalUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setFotoModal({
                        url: k.fotoBuktiBatalUrl!,
                        title: `Bukti Batal — ${k.customerNama}`,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900"
                  >
                    <Camera size={12} /> Bukti Batal
                  </button>
                )}
                {k.latitude !== null && k.longitude !== null && (
                  <a
                    href={`https://www.google.com/maps?q=${k.latitude},${k.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    <MapPin size={12} className="text-emerald-600" /> Lihat Peta
                  </a>
                )}
                {k.penawaranId && (
                  <a
                    href={`/api/penawaran/${k.penawaranId}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <FileText size={12} /> PDF SPH Terbaru
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {fotoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setFotoModal(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="truncate text-xs font-bold text-slate-900">
                {fotoModal.title}
              </div>
              <button
                type="button"
                onClick={() => setFotoModal(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fotoModal.url}
              alt={fotoModal.title}
              className="max-h-[75vh] w-full object-contain bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
}
