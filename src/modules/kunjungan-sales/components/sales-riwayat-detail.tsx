"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Package,
  ShieldCheck,
  X,
  ZoomIn,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import type { KunjunganSalesDTO } from "../queries";
import { KATEGORI_LABEL, STATUS_KUNJUNGAN_LABEL } from "../schema";
import { SalesSphPreviewModal } from "./sales-sph-preview-modal";

type FotoBuktiItem = {
  key: string;
  label: string;
  url: string;
};

function badgeKategoriCls(k: KunjunganSalesDTO["kategori"]) {
  if (k === "VISIT") return "bg-blue-100 text-blue-800";
  if (k === "TRIAL") return "bg-purple-100 text-purple-800";
  return "bg-orange-100 text-orange-800";
}

function badgeStatusCls(s: KunjunganSalesDTO["status"]) {
  if (s === "SELESAI" || s === "NEGO_DISETUJUI")
    return "bg-emerald-100 text-emerald-800";
  if (
    s === "MENUNGGU_VERIFIKASI_NEGO" ||
    s === "MENUNGGU_VERIFIKASI_BATAL" ||
    s === "MENUNGGU_VERIFIKASI_CUSTOMER"
  )
    return "bg-amber-100 text-amber-800";
  return "bg-red-100 text-red-700";
}

export function SalesRiwayatDetail({
  kunjungan,
}: {
  kunjungan: KunjunganSalesDTO;
}) {
  const [sphOpen, setSphOpen] = useState(false);
  const [lightbox, setLightbox] = useState<FotoBuktiItem | null>(null);
  const lightboxPushedRef = useRef(false);

  // Kunci Back HP saat Lightbox foto dibuka agar cuma menutup Lightbox
  useEffect(() => {
    if (!lightbox) return;
    window.history.pushState({ salesFotoLightbox: true }, "");
    lightboxPushedRef.current = true;

    const handlePop = () => {
      if (lightboxPushedRef.current) {
        lightboxPushedRef.current = false;
        setLightbox(null);
      }
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, [lightbox]);

  const closeLightbox = useCallback(() => {
    if (lightboxPushedRef.current) {
      lightboxPushedRef.current = false;
      window.history.back();
      setLightbox(null);
    } else {
      setLightbox(null);
    }
  }, []);

  const fotoList: FotoBuktiItem[] = [];
  if (kunjungan.fotoLokasiUrl) {
    fotoList.push({
      key: "lokasi",
      label: "Foto Lokasi (Check-in)",
      url: kunjungan.fotoLokasiUrl,
    });
  }
  if (kunjungan.fotoHasilTrialUrl) {
    fotoList.push({
      key: "trial",
      label: "Foto Hasil Trial",
      url: kunjungan.fotoHasilTrialUrl,
    });
  }
  if (kunjungan.fotoPenawaranUrl) {
    fotoList.push({
      key: "penawaran",
      label: "Foto Bukti Penawaran",
      url: kunjungan.fotoPenawaranUrl,
    });
  }
  if (kunjungan.fotoBuktiBatalUrl) {
    fotoList.push({
      key: "batal",
      label: "Foto Bukti Pembatalan",
      url: kunjungan.fotoBuktiBatalUrl,
    });
  }

  return (
    <div className="space-y-4">
      {/* Header Navigasi */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/sales/riwayat"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs active:scale-95"
        >
          <ArrowLeft size={14} /> Kembali ke Riwayat
        </Link>
        <span className="font-mono text-[11px] font-bold text-slate-500">
          {kunjungan.nomorKunjungan}
        </span>
      </div>

      {/* Kartu Ringkasan Customer & Status */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                badgeKategoriCls(kunjungan.kategori)
              )}
            >
              {KATEGORI_LABEL[kunjungan.kategori]}
            </span>
            {kunjungan.sumber === "DADAKAN" && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Dadakan
              </span>
            )}
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
              badgeStatusCls(kunjungan.status)
            )}
          >
            {STATUS_KUNJUNGAN_LABEL[kunjungan.status] ?? kunjungan.status}
          </span>
        </div>

        <div>
          <h1 className="text-base font-bold text-slate-900">
            {kunjungan.customerNama}
          </h1>
          <div className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
            <MapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
            <span>
              {kunjungan.customerWilayah}
              {kunjungan.customerAlamat ? ` — ${kunjungan.customerAlamat}` : ""}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Calendar size={11} /> Tanggal Jadwal
            </div>
            <div className="mt-0.5 font-semibold text-slate-800">
              {kunjungan.tanggalJadwal}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Clock size={11} /> Waktu Check-in
            </div>
            <div className="mt-0.5 font-semibold text-slate-800">
              {kunjungan.checkinAtLabel ?? "—"}
            </div>
          </div>
        </div>

        {kunjungan.catatanJadwal && (
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              Catatan Jadwal
            </div>
            <p className="mt-0.5 whitespace-pre-line">{kunjungan.catatanJadwal}</p>
          </div>
        )}
      </div>

      {/* Lokasi GPS */}
      {kunjungan.latitude !== null && kunjungan.longitude !== null && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase text-emerald-800">
              Koordinat GPS Tercatat
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-800">
              {kunjungan.latitude.toFixed(6)}, {kunjungan.longitude.toFixed(6)}
              {kunjungan.akurasiMeter !== null && (
                <span className="ml-1.5 font-sans text-[11px] text-slate-500">
                  (±{Math.round(kunjungan.akurasiMeter)}m)
                </span>
              )}
            </div>
          </div>
          <a
            href={`https://www.google.com/maps?q=${kunjungan.latitude},${kunjungan.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800 shadow-2xs active:scale-95"
          >
            <MapPin size={13} /> Peta
          </a>
        </div>
      )}

      {/* Keterangan Hasil Kunjungan */}
      {kunjungan.keteranganHasil && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-400">
            Keterangan Hasil Kunjungan
          </div>
          <p className="mt-1.5 whitespace-pre-line text-sm text-slate-800">
            {kunjungan.keteranganHasil}
          </p>
        </div>
      )}

      {/* Rincian Barang Trial */}
      {kunjungan.trialItems.length > 0 && (
        <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-purple-900">
            <Package size={14} /> Barang Trial ({kunjungan.trialItems.length} item)
          </div>
          <ul className="mt-2 divide-y divide-purple-200/60 text-xs text-purple-950">
            {kunjungan.trialItems.map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span className="font-medium">{t.namaBarang}</span>
                <span className="shrink-0 font-mono font-bold">
                  {t.qty} {t.satuan}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Rincian Surat Penawaran & Negosiasi */}
      {(kunjungan.penawaranId || kunjungan.negoItems.length > 0) && (
        <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase text-orange-800">
                Dokumen Surat Penawaran
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-sm font-bold text-slate-900">
                  {kunjungan.nomorPenawaran ?? "—"}
                </span>
                {kunjungan.pajakPersenPenawaran > 0 && (
                  <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                    Incl. PPN
                  </span>
                )}
                {kunjungan.hasilPenawaran && (
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10px] font-bold",
                      kunjungan.hasilPenawaran === "LANGSUNG_ACC"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    )}
                  >
                    {kunjungan.hasilPenawaran === "LANGSUNG_ACC"
                      ? "Langsung ACC"
                      : "Ada Nego"}
                  </span>
                )}
              </div>
            </div>

            {kunjungan.penawaranId && (
              <button
                type="button"
                onClick={() => setSphOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-2xs active:scale-95"
              >
                <FileText size={13} /> Lihat SPH
              </button>
            )}
          </div>

          {kunjungan.negoItems.length > 0 ? (
            <div className="space-y-2 border-t border-orange-200/70 pt-2.5">
              <div className="text-[11px] font-bold text-orange-900">
                Rincian Negosiasi Harga:
              </div>
              {kunjungan.negoItems.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-orange-200/70 bg-white px-3 py-2 text-xs"
                >
                  <div className="font-bold text-slate-900">
                    {n.namaBarang}{" "}
                    <span className="font-normal text-slate-500">
                      ({n.qty} {n.satuan})
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                    <span className="text-slate-500">
                      Awal: {formatRupiah(n.hargaAwalPerSatuan)}
                    </span>
                    <span className="font-semibold text-orange-800">
                      Nego: {formatRupiah(n.hargaNegoPerSatuan)}
                    </span>
                    {n.hargaDisetujuiSatuan !== null && (
                      <span className="font-bold text-emerald-700">
                        Total ACC: {formatRupiah(n.hargaDisetujuiSatuan)}
                      </span>
                    )}
                  </div>
                  {n.hargaDisetujuiSatuan !== null &&
                    n.hargaJualNonCrnAcc !== null && (
                      <div className="mt-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] text-emerald-950">
                        <div className="font-bold text-emerald-800">
                          Input Verifikasi Admin:
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span>
                            Harga Jual:{" "}
                            <b className="font-mono">
                              {formatRupiah(n.hargaJualNonCrnAcc)}/{n.satuan}
                            </b>
                          </span>
                          <span>
                            CRN:{" "}
                            <b className="font-mono text-purple-800">
                              {formatRupiah(
                                n.crnDisetujuiPerUnit ?? n.crnPerUnit
                              )}
                              /{n.satuan}
                            </b>
                            {n.crnDisetujuiPerUnit !== null &&
                              n.crnDisetujuiPerUnit !== n.crnAwalPerUnit && (
                                <span className="ml-1 text-[10px] text-slate-500">
                                  (awal {formatRupiah(n.crnAwalPerUnit)})
                                </span>
                              )}
                          </span>
                        </div>
                      </div>
                    )}
                </div>
              ))}
            </div>
          ) : (
            kunjungan.penawaranItems.length > 0 && (
              <ul className="divide-y divide-orange-200/60 border-t border-orange-200/70 pt-2 text-xs">
                {kunjungan.penawaranItems.map((it) => (
                  <li
                    key={it.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="font-medium text-slate-800">
                      {it.namaBarang} ({it.qty} {it.satuan})
                    </span>
                    <span className="shrink-0 font-mono font-bold text-slate-900">
                      {formatRupiah(it.hargaSatuanAkhir)}/{it.satuan}
                    </span>
                  </li>
                ))}
              </ul>
            )
          )}

          {kunjungan.catatanNego && (
            <div className="rounded-xl bg-white/80 px-3 py-2 text-xs text-slate-700">
              <span className="font-bold text-orange-900">Catatan Nego:</span>{" "}
              {kunjungan.catatanNego}
            </div>
          )}
        </div>
      )}

      {/* Alasan Pengajuan Pembatalan */}
      {kunjungan.alasanBatal && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950">
          <div className="font-bold uppercase text-amber-900">
            Alasan Pengajuan Batal
            {kunjungan.diajukanBatalAtLabel
              ? ` (${kunjungan.diajukanBatalAtLabel})`
              : ""}
          </div>
          <p className="mt-1 whitespace-pre-line">{kunjungan.alasanBatal}</p>
        </div>
      )}

      {/* Keputusan & Catatan Super Admin */}
      {(kunjungan.catatanVerifikasi || kunjungan.verifikatorNama) && (
        <div
          className={cn(
            "rounded-2xl border p-4 text-xs",
            kunjungan.status === "NEGO_DISETUJUI" || kunjungan.status === "SELESAI"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : kunjungan.status === "DIBATALKAN" ||
                  kunjungan.status === "NEGO_DITOLAK"
                ? "border-red-200 bg-red-50 text-red-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
          )}
        >
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck size={14} />
            <span>
              Keputusan Super Admin
              {kunjungan.verifikatorNama ? ` (${kunjungan.verifikatorNama})` : ""}
            </span>
          </div>
          {kunjungan.verifiedAtLabel && (
            <div className="mt-0.5 text-[11px] opacity-75">
              Diverifikasi pada {kunjungan.verifiedAtLabel}
            </div>
          )}
          {kunjungan.catatanVerifikasi && (
            <p className="mt-1.5 whitespace-pre-line font-medium">
              {kunjungan.catatanVerifikasi}
            </p>
          )}
        </div>
      )}

      {/* Galeri Foto Bukti Lapangan Lengkap */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700">
            <Camera size={14} className="text-emerald-700" />
            Foto Bukti Lapangan ({fotoList.length})
          </div>
          {fotoList.length > 0 && (
            <span className="text-[11px] text-slate-400">
              Tap foto untuk perbesar
            </span>
          )}
        </div>

        {fotoList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
            Tidak ada foto bukti yang terlampir pada kunjungan ini.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {fotoList.map((foto) => (
              <button
                key={foto.key}
                type="button"
                onClick={() => setLightbox(foto)}
                className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left shadow-2xs transition active:scale-[0.98]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.url}
                    alt={foto.label}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute bottom-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                    <ZoomIn size={13} />
                  </span>
                </div>
                <div className="truncate px-2.5 py-2 text-[11px] font-semibold text-slate-800">
                  {foto.label}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Info Terkunci */}
      <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] text-slate-400">
        <CheckCircle2 size={12} /> Data kunjungan tersimpan permanen untuk audit lapangan.
      </div>

      {/* Preview SPH In-App (tanpa keluar PWA) */}
      <SalesSphPreviewModal
        open={sphOpen}
        penawaranId={kunjungan.penawaranId}
        nomorPenawaran={kunjungan.nomorPenawaran}
        onClose={() => setSphOpen(false)}
      />

      {/* Lightbox Foto (Back HP cuma nutup lightbox) */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/90"
          onClick={closeLightbox}
        >
          <div
            className="flex shrink-0 items-center justify-between gap-2 bg-black/70 px-4 py-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="truncate text-xs font-bold">{lightbox.label}</div>
            <button
              type="button"
              onClick={closeLightbox}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
            >
              <X size={15} /> Tutup
            </button>
          </div>
          <div
            className="flex flex-1 items-center justify-center p-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.url}
              alt={lightbox.label}
              className="max-h-[82vh] max-w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
