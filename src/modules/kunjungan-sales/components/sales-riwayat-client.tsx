"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Camera,
  ChevronRight,
  FileText,
  MapPin,
  Package,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { KunjunganSalesDTO } from "../queries";
import {
  KATEGORI_LABEL,
  STATUS_KUNJUNGAN_LABEL,
  type KategoriKunjungan,
} from "../schema";

function hitungFotoBukti(k: KunjunganSalesDTO): number {
  let n = 0;
  if (k.fotoLokasiUrl) n += 1;
  if (k.fotoHasilTrialUrl) n += 1;
  if (k.fotoPenawaranUrl) n += 1;
  if (k.fotoBuktiBatalUrl) n += 1;
  return n;
}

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
          k.kategori === "VISIT" && k.status === "MENUNGGU_VERIFIKASI_BATAL"
      ).length,
      TRIAL: riwayat.filter(
        (k) =>
          k.kategori === "TRIAL" && k.status === "MENUNGGU_VERIFIKASI_BATAL"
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
        k.customerWilayah.toLowerCase().includes(q) ||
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
          Tap kartu riwayat untuk melihat detail lengkap hasil kunjungan, foto bukti, &amp; dokumen SPH.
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
          {listTampil.map((k) => {
            const jumlahFoto = hitungFotoBukti(k);
            return (
              <Link
                key={k.id}
                href={`/sales/${k.id}`}
                className="block space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition active:scale-[0.99] hover:border-emerald-400"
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

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-slate-900">
                      {k.customerNama}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={12} className="shrink-0 text-slate-400" />
                      <span className="truncate">
                        {k.customerWilayah} · {k.checkinAtLabel ?? k.tanggalJadwal}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={20} className="shrink-0 text-emerald-700" />
                </div>

                {k.keteranganHasil && (
                  <p className="line-clamp-2 text-xs text-slate-600">
                    {k.keteranganHasil}
                  </p>
                )}

                {k.catatanVerifikasi && (
                  <div
                    className={cn(
                      "line-clamp-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium",
                      k.status === "NEGO_DISETUJUI"
                        ? "bg-emerald-50 text-emerald-900"
                        : "bg-red-50 text-red-800"
                    )}
                  >
                    <strong>Super Admin:</strong> {k.catatanVerifikasi}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                  {jumlahFoto > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      <Camera size={11} className="text-emerald-700" />
                      {jumlahFoto} Foto
                    </span>
                  )}
                  {k.trialItems.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2 py-0.5 font-semibold text-purple-800">
                      <Package size={11} />
                      {k.trialItems.length} Barang Trial
                    </span>
                  )}
                  {k.nomorPenawaran && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2 py-0.5 font-semibold text-orange-800">
                      <FileText size={11} />
                      {k.nomorPenawaran}
                    </span>
                  )}
                  <span className="ml-auto text-[10px] font-semibold text-emerald-700">
                    Lihat detail →
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
