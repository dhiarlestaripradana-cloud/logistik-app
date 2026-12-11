"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Fuel,
  Gauge,
  MapPin,
  Receipt,
  ShieldCheck,
  Truck,
  Wallet,
  X,
  ZoomIn,
} from "lucide-react";
import { Badge, type BadgeLevel } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import type { RiwayatDetailDriverDTO } from "../queries";

const STATUS_BADGE: Record<string, { level: BadgeLevel; label: string }> = {
  MENUNGGU_VERIFIKASI: { level: "KUNING", label: "Menunggu Verifikasi" },
  SELESAI: { level: "HIJAU", label: "Selesai" },
  DIBATALKAN: { level: "MERAH", label: "Dibatalkan" },
};

const LABEL_KATEGORI: Record<string, string> = {
  BBM: "BBM",
  PAK_OGAH: "Pak Ogah",
  PARKIR: "Parkir",
  STEAM: "Steam / Cuci",
  SERVIS_DARURAT: "Servis Darurat",
  LAINNYA: "Lainnya",
};

type FotoItem = {
  id: string;
  label: string;
  sublabel: string;
  url: string;
};

export function DriverRiwayatDetail({ d }: { d: RiwayatDetailDriverDTO }) {
  const [lightbox, setLightbox] = useState<FotoItem | null>(null);
  const lightboxPushedRef = useRef(false);

  // Kunci tombol Back HP saat Lightbox foto dibuka agar hanya menutup Lightbox
  useEffect(() => {
    if (!lightbox) return;
    window.history.pushState({ driverFotoLightbox: true }, "");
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

  const badge = STATUS_BADGE[d.status] ?? {
    level: "ABU" as const,
    label: d.status,
  };

  const fotoList: FotoItem[] = d.biaya
    .filter((b) => Boolean(b.fotoBuktiUrl))
    .map((b) => ({
      id: b.id,
      label: LABEL_KATEGORI[b.kategori] ?? b.kategori,
      sublabel: [
        formatRupiah(b.nominal),
        b.liter ? `${b.liter.toLocaleString("id-ID")} L` : null,
        b.keterangan ? b.keterangan : null,
      ]
        .filter(Boolean)
        .join(" · "),
      url: b.fotoBuktiUrl!,
    }));

  const isDibatalkan = d.status === "DIBATALKAN";

  return (
    <div className="space-y-4">
      {/* Header Navigasi */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/riwayat"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs active:scale-95"
        >
          <ArrowLeft size={14} /> Kembali ke Riwayat
        </Link>
        <Badge level={badge.level}>{badge.label}</Badge>
      </div>

      {/* Ringkasan Surat Jalan & Armada */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              No. Surat Jalan · Cabang {d.cabangNama}
            </div>
            <h1 className="font-mono text-base font-bold text-slate-900">
              {d.nomorSj}
            </h1>
          </div>
          <Badge level={d.metodeUangJalan === "REKENING" ? "BIRU" : "HIJAU"}>
            {d.metodeUangJalan === "REKENING" ? "Transfer" : "Tunai"}
          </Badge>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <Truck size={14} className="shrink-0 text-blue-600" />
          <span className="font-semibold text-slate-900">{d.kendaraan}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              Tanggal Berangkat
            </div>
            <div className="mt-0.5 font-semibold text-slate-800">
              {d.tanggalBerangkat}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-400">
              <Clock size={10} /> Mulai Jalan
            </div>
            <div className="mt-0.5 font-semibold text-slate-800">
              {d.berangkatAktual ?? "—"}
            </div>
          </div>
          {d.submittedAt && (
            <div className="col-span-2 rounded-xl bg-slate-50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-slate-400">
                Laporan Dikirim
              </div>
              <div className="mt-0.5 font-semibold text-slate-800">
                {d.submittedAt}
              </div>
            </div>
          )}
        </div>

        {d.catatanTrip && (
          <div className="rounded-xl bg-blue-50/70 px-3 py-2 text-xs text-blue-950">
            <span className="font-bold">Catatan Surat Jalan:</span>{" "}
            {d.catatanTrip}
          </div>
        )}
      </div>

      {/* Kilometer */}
      {!isDibatalkan && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <Gauge size={14} className="text-blue-600" /> Kilometer Perjalanan
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 px-2 py-2.5">
              <div className="text-[10px] font-semibold text-slate-400">
                KM Awal
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                {d.kmAwal.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 px-2 py-2.5">
              <div className="text-[10px] font-semibold text-slate-400">
                KM Akhir
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-slate-900">
                {d.kmAkhir !== null ? d.kmAkhir.toLocaleString("id-ID") : "—"}
              </div>
            </div>
            <div className="rounded-xl bg-blue-50 px-2 py-2.5">
              <div className="text-[10px] font-semibold text-blue-700">
                Jarak Tempuh
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-blue-900">
                {d.kmTempuh !== null
                  ? `${d.kmTempuh.toLocaleString("id-ID")} KM`
                  : "—"}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ringkasan Uang Jalan & Rekonsiliasi */}
      {!isDibatalkan && (
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <Wallet size={14} className="text-emerald-600" /> Ringkasan Uang &amp;
            Rekonsiliasi
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">
                Uang Jalan ({d.metodeUangJalan === "REKENING" ? "Transfer" : "Tunai"})
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {formatRupiah(d.uangJalan)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                Uang Drop Dibawa (Satpam + Gudang)
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {formatRupiah(d.komitmenDibawa)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5">
              <span className="font-semibold text-slate-700">
                Total Dana Dibawa
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatRupiah(d.totalDanaDibawa)}
              </span>
            </div>

            <div className="flex justify-between pt-1.5">
              <span className="text-slate-500">Total Biaya Laporan Driver</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatRupiah(d.totalBiayaDriver)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">
                Uang Drop Terkirim (Sah Terpakai)
              </span>
              <span className="font-mono font-semibold text-slate-900">
                {formatRupiah(d.komitmenTerkirim)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5">
              <span className="font-semibold text-slate-700">
                Total Realisasi
              </span>
              <span className="font-mono font-bold text-slate-900">
                {formatRupiah(d.totalRealisasi)}
              </span>
            </div>
          </div>

          <div
            className={cn(
              "flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold",
              d.selisih > 0
                ? "bg-emerald-50 text-emerald-900"
                : d.selisih < 0
                  ? "bg-amber-50 text-amber-900"
                  : "bg-slate-100 text-slate-800"
            )}
          >
            <span>
              {d.selisih > 0
                ? "Sisa Dikembalikan ke Kantor"
                : d.selisih < 0
                  ? "Kekurangan (Reimburse Kantor)"
                  : "Selisih (Pas)"}
            </span>
            <span className="font-mono text-sm">
              {formatRupiah(Math.abs(d.selisih))}
            </span>
          </div>
        </div>
      )}

      {/* Daftar Tujuan / Titik Drop */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
          <MapPin size={14} className="text-blue-600" /> Titik Tujuan Pengiriman (
          {d.tujuan.length})
        </div>

        <ul className="divide-y divide-slate-100">
          {d.tujuan.map((t) => (
            <li key={t.id} className="py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    {t.urutan}. {t.namaCustomer}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t.wilayah}
                    {t.alamat && t.alamat !== "-" ? ` · ${t.alamat}` : ""}
                  </div>
                </div>
                <Badge
                  level={
                    t.statusDrop === "TERKIRIM"
                      ? "HIJAU"
                      : t.statusDrop === "GAGAL"
                        ? "MERAH"
                        : "ABU"
                  }
                >
                  {t.statusDrop}
                </Badge>
              </div>
              {(t.uangSatpam > 0 || t.uangGudang > 0) && (
                <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    Satpam: <b>{formatRupiah(t.uangSatpam)}</b>
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">
                    Gudang: <b>{formatRupiah(t.uangGudang)}</b>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Rincian Biaya Perjalanan yang Diinput Driver */}
      {!isDibatalkan && (
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
              <Receipt size={14} className="text-blue-600" /> Rincian Biaya Laporan (
              {d.biaya.length})
            </div>
            <span className="font-mono text-xs font-bold text-slate-900">
              {formatRupiah(d.totalBiayaDriver)}
            </span>
          </div>

          {d.biaya.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">
              Tidak ada pengeluaran tambahan yang dilaporkan.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.biaya.map((b) => (
                <li
                  key={b.id}
                  className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                      <span>{LABEL_KATEGORI[b.kategori] ?? b.kategori}</span>
                      {b.liter !== null && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                          <Fuel size={10} /> {b.liter.toLocaleString("id-ID")} L
                        </span>
                      )}
                      {b.namaTujuan && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          {b.namaTujuan}
                        </span>
                      )}
                    </div>
                    {b.keterangan && (
                      <div className="mt-0.5 text-slate-500">{b.keterangan}</div>
                    )}
                  </div>
                  <span className="shrink-0 font-mono font-bold text-slate-900">
                    {formatRupiah(b.nominal)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Catatan Driver */}
      {d.catatanDriver && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-[11px] font-bold uppercase text-slate-400">
            Catatan Driver
          </div>
          <p className="mt-1 whitespace-pre-line text-xs text-slate-800">
            {d.catatanDriver}
          </p>
        </div>
      )}

      {/* Status Verifikasi Admin */}
      {(d.verifiedAt || d.catatanAdmin) && (
        <div
          className={cn(
            "rounded-2xl border p-4 text-xs",
            d.status === "SELESAI"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-amber-200 bg-amber-50 text-amber-950"
          )}
        >
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck size={14} />
            <span>
              {d.status === "SELESAI"
                ? `Diverifikasi${d.verifikatorNama ? ` oleh ${d.verifikatorNama}` : ""}`
                : "Catatan Admin"}
            </span>
          </div>
          {d.verifiedAt && (
            <div className="mt-0.5 text-[11px] opacity-80">
              Disahkan pada {d.verifiedAt}
            </div>
          )}
          {d.catatanAdmin && (
            <p className="mt-1.5 whitespace-pre-line font-medium">
              {d.catatanAdmin}
            </p>
          )}
        </div>
      )}

      {/* Galeri Foto Bukti Struk / Nota */}
      {!isDibatalkan && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700">
              <Camera size={14} className="text-blue-600" />
              Foto Bukti &amp; Struk ({fotoList.length})
            </div>
            {fotoList.length > 0 && (
              <span className="text-[11px] text-slate-400">
                Tap foto untuk perbesar
              </span>
            )}
          </div>

          {fotoList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
              Tidak ada foto struk / bukti yang dilampirkan pada laporan ini.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {fotoList.map((foto) => (
                <button
                  key={foto.id}
                  type="button"
                  onClick={() => setLightbox(foto)}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left shadow-2xs transition active:scale-[0.98]"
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
                  <div className="px-2.5 py-2">
                    <div className="truncate text-[11px] font-bold text-slate-900">
                      {foto.label}
                    </div>
                    <div className="truncate text-[10px] text-slate-500">
                      {foto.sublabel}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 py-1 text-[11px] text-slate-400">
        <CheckCircle2 size={12} /> Arsip riwayat perjalanan milik akun driver ini.
      </div>

      {/* Lightbox Foto (Back HP hanya menutup Lightbox) */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/90"
          onClick={closeLightbox}
        >
          <div
            className="flex shrink-0 items-center justify-between gap-2 bg-black/70 px-4 py-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">{lightbox.label}</div>
              <div className="truncate text-[10px] text-slate-300">
                {lightbox.sublabel}
              </div>
            </div>
            <button
              type="button"
              onClick={closeLightbox}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold text-white"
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
