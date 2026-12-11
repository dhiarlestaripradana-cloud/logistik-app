"use client";

import Link from "next/link";
import {
  Calendar,
  Camera,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Package,
  ShieldCheck,
  User,
  X,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import type { KunjunganSalesDTO } from "../queries";
import { KATEGORI_LABEL, STATUS_KUNJUNGAN_LABEL } from "../schema";

function badgeKategoriCls(k: KunjunganSalesDTO["kategori"]) {
  if (k === "VISIT") return "bg-blue-50 text-blue-700 border-blue-200";
  if (k === "TRIAL") return "bg-purple-50 text-purple-700 border-purple-200";
  return "bg-orange-50 text-orange-700 border-orange-200";
}

function badgeStatusCls(s: KunjunganSalesDTO["status"]) {
  if (s === "SELESAI" || s === "NEGO_DISETUJUI")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (
    s === "MENUNGGU_VERIFIKASI_NEGO" ||
    s === "MENUNGGU_VERIFIKASI_BATAL" ||
    s === "MENUNGGU_VERIFIKASI_CUSTOMER"
  )
    return "bg-amber-50 text-amber-800 border-amber-300";
  if (s === "NEGO_DITOLAK" || s === "DIBATALKAN")
    return "bg-red-50 text-red-700 border-red-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}

export function KunjunganDetailModal({
  item,
  isSuperAdmin,
  onClose,
  onPreviewFoto,
}: {
  item: KunjunganSalesDTO | null;
  isSuperAdmin: boolean;
  onClose: () => void;
  onPreviewFoto: (url: string, title: string) => void;
}) {
  if (!item) return null;

  const fotoList: Array<{ key: string; label: string; url: string }> = [];
  if (item.fotoLokasiUrl) {
    fotoList.push({
      key: "lokasi",
      label: "Foto Lokasi (Check-in)",
      url: item.fotoLokasiUrl,
    });
  }
  if (item.fotoHasilTrialUrl) {
    fotoList.push({
      key: "trial",
      label: "Foto Hasil Trial",
      url: item.fotoHasilTrialUrl,
    });
  }
  if (item.fotoPenawaranUrl) {
    fotoList.push({
      key: "penawaran",
      label: "Foto Bukti Penawaran",
      url: item.fotoPenawaranUrl,
    });
  }
  if (item.fotoBuktiBatalUrl) {
    fotoList.push({
      key: "batal",
      label: "Foto Bukti Pembatalan",
      url: item.fotoBuktiBatalUrl,
    });
  }

  const bisaVerifikasi =
    item.status === "MENUNGGU_VERIFIKASI_BATAL" ||
    (isSuperAdmin &&
      (item.status === "MENUNGGU_VERIFIKASI_NEGO" ||
        item.status === "MENUNGGU_VERIFIKASI_CUSTOMER"));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-2xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {item.nomorKunjungan}
              </span>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  badgeKategoriCls(item.kategori)
                )}
              >
                {KATEGORI_LABEL[item.kategori]}
              </span>
              <span
                className={cn(
                  "rounded px-2 py-0.5 text-[11px] font-semibold",
                  item.sumber === "DADAKAN"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-200 text-slate-700"
                )}
              >
                {item.sumber === "DADAKAN" ? "Dadakan" : "Jadwal Kantor"}
              </span>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                  badgeStatusCls(item.status)
                )}
              >
                {STATUS_KUNJUNGAN_LABEL[item.status] ?? item.status}
              </span>
            </div>
            <h2 className="mt-1.5 text-base font-bold text-slate-900">
              {item.customerNama}
            </h2>
            <p className="text-xs text-slate-500">
              {item.customerWilayah}
              {item.customerAlamat ? ` — ${item.customerAlamat}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            aria-label="Tutup detail"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body Scrollable */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {/* Info Ringkasan */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-400">
                <User size={12} /> Sales
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {item.salesNama}
              </div>
              <div className="text-[11px] text-slate-500">
                Dibuat oleh: {item.dibuatOlehNama}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-400">
                <Calendar size={12} /> Tanggal Jadwal
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {item.tanggalJadwal}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-400">
                <Clock size={12} /> Waktu Check-in
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-slate-900">
                {item.checkinAtLabel ?? "Belum check-in"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center gap-1 text-[11px] font-semibold uppercase text-slate-400">
                <MapPin size={12} /> Lokasi GPS
              </div>
              {item.latitude !== null && item.longitude !== null ? (
                <div className="mt-0.5">
                  <a
                    href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Buka Google Maps <ExternalLink size={11} />
                  </a>
                  <div className="font-mono text-[10px] text-slate-500">
                    {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                    {item.akurasiMeter !== null
                      ? ` (±${Math.round(item.akurasiMeter)}m)`
                      : ""}
                  </div>
                </div>
              ) : (
                <div className="mt-0.5 text-xs text-slate-400">Belum ada GPS</div>
              )}
            </div>
          </div>

          {/* Catatan Jadwal */}
          {item.catatanJadwal && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="font-bold uppercase text-slate-500">
                Catatan Jadwal
              </div>
              <p className="mt-1 whitespace-pre-line text-slate-800">
                {item.catatanJadwal}
              </p>
            </div>
          )}

          {/* Keterangan Hasil Kunjungan */}
          {item.keteranganHasil && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-bold uppercase text-slate-500">
                Keterangan Hasil Kunjungan (Input Sales)
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm text-slate-900">
                {item.keteranganHasil}
              </p>
            </div>
          )}

          {/* Barang Trial */}
          {item.trialItems.length > 0 && (
            <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-purple-900">
                <Package size={14} /> Daftar Barang Trial ({item.trialItems.length})
              </div>
              <table className="w-full text-xs">
                <thead className="border-b border-purple-200 text-left text-[11px] uppercase text-purple-700">
                  <tr>
                    <th className="py-1.5">Nama Barang</th>
                    <th className="py-1.5 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100">
                  {item.trialItems.map((t) => (
                    <tr key={t.id}>
                      <td className="py-1.5 font-medium text-slate-900">
                        {t.namaBarang}
                      </td>
                      <td className="py-1.5 text-right font-mono font-bold text-purple-900">
                        {t.qty} {t.satuan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Surat Penawaran & Negosiasi */}
          {(item.penawaranId || item.negoItems.length > 0) && (
            <div className="space-y-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase text-orange-800">
                    Surat Penawaran &amp; Negosiasi
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {item.nomorPenawaran ?? "—"}
                    </span>
                    {item.statusPenawaran && (
                      <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        SPH: {item.statusPenawaran}
                      </span>
                    )}
                    {item.pajakPersenPenawaran > 0 && (
                      <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        Incl. PPN{" "}
                        {isSuperAdmin ? `${item.pajakPersenPenawaran}%` : ""}
                      </span>
                    )}
                    {item.hasilPenawaran && (
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-[10px] font-bold",
                          item.hasilPenawaran === "LANGSUNG_ACC"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        )}
                      >
                        {item.hasilPenawaran === "LANGSUNG_ACC"
                          ? "Langsung ACC"
                          : "Ada Nego"}
                      </span>
                    )}
                  </div>
                </div>
                {item.penawaranId && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/penawaran/${item.penawaranId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      <FileText size={13} /> Detail Lengkap SPH
                    </Link>
                    <a
                      href={`/api/penawaran/${item.penawaranId}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <FileText size={13} /> Buka PDF SPH <ExternalLink size={11} />
                    </a>
                  </div>
                )}
              </div>

              {item.negoItems.length > 0 ? (
                <div className="overflow-x-auto rounded-lg border border-orange-200 bg-white">
                  <table className="w-full text-xs">
                    <thead className="border-b border-orange-100 bg-orange-50/60 text-[11px] uppercase text-orange-900">
                      <tr>
                        <th className="px-3 py-2 text-left">Barang</th>
                        <th className="px-3 py-2 text-right">Harga Awal</th>
                        <th className="px-3 py-2 text-right">Ajuan Nego</th>
                        <th className="px-3 py-2 text-right">Total ACC</th>
                        <th className="px-3 py-2 text-right">
                          Input Admin (Harga Jual &amp; CRN)
                        </th>
                        {isSuperAdmin && (
                          <th className="px-3 py-2 text-right">
                            Est. Margin Nego
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.negoItems.map((n) => (
                        <tr key={n.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {n.namaBarang}{" "}
                            <span className="text-slate-400">
                              ({n.qty} {n.satuan})
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-600">
                            {formatRupiah(n.hargaAwalPerSatuan)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-orange-800">
                            {formatRupiah(n.hargaNegoPerSatuan)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">
                            {n.hargaDisetujuiSatuan !== null
                              ? formatRupiah(n.hargaDisetujuiSatuan)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-slate-700">
                            {n.hargaDisetujuiSatuan !== null &&
                            n.hargaJualNonCrnAcc !== null ? (
                              <div className="space-y-0.5 text-[11px]">
                                <div>
                                  Harga Jual:{" "}
                                  <b className="text-slate-900">
                                    {formatRupiah(n.hargaJualNonCrnAcc)}
                                  </b>
                                </div>
                                <div className="text-purple-800">
                                  CRN:{" "}
                                  <b>
                                    {formatRupiah(
                                      n.crnDisetujuiPerUnit ?? n.crnPerUnit
                                    )}
                                  </b>
                                  {n.crnDisetujuiPerUnit !== null &&
                                    n.crnDisetujuiPerUnit !==
                                      n.crnAwalPerUnit && (
                                      <span className="ml-1 text-[10px] text-slate-400">
                                        (awal {formatRupiah(n.crnAwalPerUnit)})
                                      </span>
                                    )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                CRN awal: {formatRupiah(n.crnAwalPerUnit)}
                              </span>
                            )}
                          </td>
                          {isSuperAdmin && (
                            <td
                              className={cn(
                                "px-3 py-2 text-right font-mono font-semibold",
                                n.isRugiJikaNego
                                  ? "text-red-600"
                                  : "text-emerald-700"
                              )}
                            >
                              {formatRupiah(n.marginJikaNegoSatuan)}/{n.satuan}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                item.penawaranItems.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-orange-200 bg-white">
                    <table className="w-full text-xs">
                      <thead className="border-b border-orange-100 bg-orange-50/60 text-[11px] uppercase text-orange-900">
                        <tr>
                          <th className="px-3 py-2 text-left">Barang</th>
                          <th className="px-3 py-2 text-right">Qty</th>
                          <th className="px-3 py-2 text-right">Harga Satuan</th>
                          <th className="px-3 py-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {item.penawaranItems.map((pi) => (
                          <tr key={pi.id}>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {pi.namaBarang}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {pi.qty} {pi.satuan}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {formatRupiah(pi.hargaSatuanAkhir)}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-bold">
                              {formatRupiah(pi.hargaJualFinal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}

              {item.catatanNego && (
                <div className="rounded-lg bg-white px-3 py-2 text-xs text-slate-700">
                  <strong className="text-orange-900">Catatan Nego:</strong>{" "}
                  {item.catatanNego}
                </div>
              )}
            </div>
          )}

          {/* Alasan Pembatalan */}
          {item.alasanBatal && (
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-red-950">
              <div className="font-bold uppercase text-red-800">
                Alasan Pengajuan Pembatalan
                {item.diajukanBatalAtLabel
                  ? ` (${item.diajukanBatalAtLabel})`
                  : ""}
              </div>
              <p className="mt-1 whitespace-pre-line">{item.alasanBatal}</p>
            </div>
          )}

          {/* Keputusan & Catatan Verifikasi */}
          {(item.catatanVerifikasi || item.verifikatorNama) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <ShieldCheck size={14} className="text-emerald-700" />
                <span>
                  Verifikasi
                  {item.verifikatorNama ? ` oleh ${item.verifikatorNama}` : ""}
                  {item.verifiedAtLabel ? ` · ${item.verifiedAtLabel}` : ""}
                </span>
              </div>
              {item.catatanVerifikasi && (
                <p className="mt-1.5 whitespace-pre-line text-slate-700">
                  {item.catatanVerifikasi}
                </p>
              )}
            </div>
          )}

          {/* Galeri Foto Bukti Lapangan */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-600">
                <Camera size={14} className="text-emerald-700" />
                Foto Bukti Lapangan ({fotoList.length})
              </div>
              {fotoList.length > 0 && (
                <span className="text-[11px] text-slate-400">
                  Klik foto untuk perbesar
                </span>
              )}
            </div>

            {fotoList.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-400">
                Belum ada foto bukti yang diunggah untuk kunjungan ini.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {fotoList.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() =>
                      onPreviewFoto(f.url, `${f.label} — ${item.customerNama}`)
                    }
                    className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:border-emerald-400 hover:shadow-sm"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={f.url}
                        alt={f.label}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute bottom-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                        <ZoomIn size={13} />
                      </span>
                    </div>
                    <div className="truncate px-2.5 py-2 text-xs font-semibold text-slate-800">
                      {f.label}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <div>
            {bisaVerifikasi && (
              <Link
                href={
                  item.status === "MENUNGGU_VERIFIKASI_CUSTOMER"
                    ? `/kunjungan-sales/verifikasi/customer/${item.customerId}`
                    : `/kunjungan-sales/verifikasi/${item.id}`
                }
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tinjau &amp; Verifikasi →
              </Link>
            )}
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    </div>
  );
}
