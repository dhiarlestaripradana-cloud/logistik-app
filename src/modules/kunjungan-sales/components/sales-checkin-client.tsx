"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
  FileText,
  Send,
  AlertCircle,
  ExternalLink,
  XCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import { ajukanBatalKunjunganSales, submitKunjunganSales } from "../actions";
import type { KunjunganSalesDTO, OpsiBarangTrialDTO } from "../queries";
import { KATEGORI_LABEL } from "../schema";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { SalesCameraPhoto } from "./sales-camera-photo";

export function SalesCheckinClient({
  kunjungan,
  salesNama,
  barangTrialList,
}: {
  kunjungan: KunjunganSalesDTO;
  salesNama: string;
  barangTrialList: OpsiBarangTrialDTO[];
}) {
  const router = useRouter();
  const [pendingSubmit, startSubmit] = useTransition();

  // Langkah 1: GPS + Foto Lokasi
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    acc?: number;
  } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  const [fotoLokasiUrl, setFotoLokasiUrl] = useState("");

  // Langkah 2: Umum & per Kategori
  const [keteranganHasil, setKeteranganHasil] = useState("");

  // TRIAL (hanya dipakai jika belum diisi oleh Admin saat penjadwalan — misal Kunjungan Dadakan)
  const hasAdminTrialItems = kunjungan.trialItems.length > 0;
  const barangTrialOptions = useMemo(
    () =>
      barangTrialList.map((b) => ({
        value: b.key,
        label: `[${b.kode}] ${b.nama}`,
        sublabel: `Satuan: ${b.satuan}`,
        searchText: `${b.kode} ${b.nama} ${b.satuan}`,
      })),
    [barangTrialList]
  );
  const [trialItems, setTrialItems] = useState<
    Array<{ barangKey: string; qtyStr: string }>
  >([{ barangKey: "", qtyStr: "1" }]);
  const [fotoHasilTrialUrl, setFotoHasilTrialUrl] = useState("");

  // PENAWARAN
  const [hasilPenawaran, setHasilPenawaran] = useState<
    "LANGSUNG_ACC" | "ADA_NEGO"
  >("LANGSUNG_ACC");
  const [catatanNego, setCatatanNego] = useState("");
  const [fotoPenawaranUrl, setFotoPenawaranUrl] = useState("");
  const [negoPrices, setNegoPrices] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const it of kunjungan.penawaranItems) {
      m[it.id] = String(Math.round(it.hargaSatuanAkhir));
    }
    return m;
  });

  const [submitErr, setSubmitErr] = useState<string | null>(null);

  // State modal Pengajuan Batal Kunjungan (berlaku untuk Visit / Trial / Penawaran)
  const [batalOpen, setBatalOpen] = useState(false);
  const [alasanBatal, setAlasanBatal] = useState("");
  const [fotoBuktiBatalUrl, setFotoBuktiBatalUrl] = useState("");
  const [batalErr, setBatalErr] = useState<string | null>(null);
  const [pendingBatal, startBatal] = useTransition();

  const handleAjukanBatal = (e: React.FormEvent) => {
    e.preventDefault();
    setBatalErr(null);
    if (alasanBatal.trim().length < 5) {
      setBatalErr("Tuliskan alasan pembatalan minimal 5 karakter.");
      return;
    }
    if (!fotoBuktiBatalUrl) {
      setBatalErr("Foto bukti pembatalan (chat WA / lokasi) wajib diunggah.");
      return;
    }
    startBatal(async () => {
      const res = await ajukanBatalKunjunganSales({
        kunjunganId: kunjungan.id,
        alasanBatal: alasanBatal.trim(),
        fotoBuktiBatalUrl,
      });
      if (!res.success) {
        setBatalErr(res.error ?? "Gagal mengajukan pembatalan kunjungan.");
        return;
      }
      setBatalOpen(false);
      router.push("/sales/riwayat");
      router.refresh();
    });
  };

  const ambilGps = () => {
    setGpsErr(null);
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setGpsErr(
        "Browser memblokir GPS pada koneksi non-HTTPS. Akses aplikasi melalui HTTPS (atau localhost saat pengujian lokal)."
      );
      return;
    }
    if (!navigator.geolocation) {
      setGpsErr("Perangkat/browser ini tidak mendukung GPS (Geolocation).");
      return;
    }
    setGpsLoading(true);

    const onSuccess = (pos: GeolocationPosition) => {
      setCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        acc: pos.coords.accuracy,
      });
      setGpsLoading(false);
    };

    const onFinalError = (err: GeolocationPositionError) => {
      setGpsLoading(false);
      if (err.code === 1) {
        setGpsErr(
          "Izin lokasi ditolak. Pastikan izin Lokasi/GPS aktif di browser & perangkat, lalu muat ulang halaman."
        );
      } else if (err.code === 2) {
        setGpsErr(
          "Lokasi tidak tersedia saat ini. Pastikan GPS / Location Service perangkat aktif dan coba lagi."
        );
      } else {
        setGpsErr(
          "Waktu pencarian sinyal GPS habis. Coba geser ke area lebih terbuka lalu tekan tombol lagi."
        );
      }
    };

    // Coba akurasi tinggi dulu (GPS HP), fallback ke network/Wi-Fi location jika timeout/unavailable (misal indoor/laptop)
    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err.code === 1) {
          onFinalError(err);
          return;
        }
        navigator.geolocation.getCurrentPosition(onSuccess, onFinalError, {
          enableHighAccuracy: false,
          timeout: 15000,
          maximumAge: 30000,
        });
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitErr(null);

    if (!coords) {
      setSubmitErr("Ambil lokasi GPS (Shareloc) terlebih dahulu.");
      return;
    }
    if (!fotoLokasiUrl) {
      setSubmitErr("Foto realtime di lokasi customer wajib diambil.");
      return;
    }

    if (kunjungan.kategori === "PENAWARAN" && hasilPenawaran === "ADA_NEGO") {
      for (const it of kunjungan.penawaranItems) {
        const val = Number((negoPrices[it.id] ?? "").replace(/[^0-9]/g, ""));
        if (!Number.isFinite(val) || val <= 0) {
          setSubmitErr(
            `Harga nego untuk ${it.namaBarang} wajib diisi lebih dari Rp 0.`
          );
          return;
        }
      }
    }

    if (kunjungan.kategori === "TRIAL" && !hasAdminTrialItems) {
      const filled = trialItems.filter((t) => t.barangKey.trim() !== "");
      if (filled.length === 0) {
        setSubmitErr("Minimal 1 barang trial yang dibawa wajib dipilih.");
        return;
      }
      for (const t of filled) {
        const qty = Number(t.qtyStr.replace(",", "."));
        if (!Number.isFinite(qty) || qty <= 0) {
          setSubmitErr("Quantity barang trial wajib lebih dari 0.");
          return;
        }
      }
    }

    startSubmit(async () => {
      const res = await submitKunjunganSales({
        kunjunganId: kunjungan.id,
        latitude: coords.lat,
        longitude: coords.lng,
        akurasiMeter: coords.acc,
        fotoLokasiUrl,
        keteranganHasil,
        trialItems:
          kunjungan.kategori === "TRIAL" && !hasAdminTrialItems
            ? trialItems
                .filter((t) => t.barangKey)
                .map((t) => ({
                  barangKey: t.barangKey,
                  qty: Number(t.qtyStr.replace(",", ".")),
                }))
            : undefined,
        fotoHasilTrialUrl:
          kunjungan.kategori === "TRIAL" ? fotoHasilTrialUrl : undefined,
        hasilPenawaran:
          kunjungan.kategori === "PENAWARAN" ? hasilPenawaran : undefined,
        catatanNego:
          kunjungan.kategori === "PENAWARAN" && hasilPenawaran === "ADA_NEGO"
            ? catatanNego
            : undefined,
        negoItems:
          kunjungan.kategori === "PENAWARAN" && hasilPenawaran === "ADA_NEGO"
            ? kunjungan.penawaranItems.map((it) => ({
                penawaranItemId: it.id,
                hargaNegoPerSatuan: Number(
                  (negoPrices[it.id] ?? "").replace(/[^0-9]/g, "")
                ),
              }))
            : undefined,
        fotoPenawaranUrl:
          kunjungan.kategori === "PENAWARAN" ? fotoPenawaranUrl : undefined,
      });

      if (!res.success) {
        setSubmitErr(res.error ?? "Gagal mengirim laporan kunjungan.");
        return;
      }

      router.push("/sales/riwayat");
      router.refresh();
    });
  };

  if (kunjungan.status !== "TERJADWAL") {
    const isMenungguCustomer =
      kunjungan.status === "MENUNGGU_VERIFIKASI_CUSTOMER";
    const isMenungguBatal = kunjungan.status === "MENUNGGU_VERIFIKASI_BATAL";
    return (
      <div className="space-y-4">
        <Link
          href={isMenungguCustomer ? "/sales" : "/sales/riwayat"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"
        >
          <ArrowLeft size={14} />{" "}
          {isMenungguCustomer ? "Kembali ke Jadwal" : "Kembali ke Riwayat"}
        </Link>
        <div
          className={cn(
            "rounded-2xl border p-5 text-center",
            isMenungguCustomer || isMenungguBatal
              ? "border-amber-200 bg-amber-50"
              : kunjungan.status === "DIBATALKAN"
                ? "border-red-200 bg-red-50"
                : "border-emerald-200 bg-emerald-50"
          )}
        >
          {isMenungguCustomer ? (
            <AlertCircle size={32} className="mx-auto text-amber-600" />
          ) : (
            <CheckCircle2
              size={32}
              className={cn(
                "mx-auto",
                isMenungguBatal
                  ? "text-amber-600"
                  : kunjungan.status === "DIBATALKAN"
                    ? "text-red-600"
                    : "text-emerald-600"
              )}
            />
          )}
          <div className="mt-2 text-sm font-bold text-slate-900">
            {isMenungguCustomer
              ? "Customer Baru Menunggu Verifikasi Super Admin"
              : isMenungguBatal
                ? "Pengajuan Batal Sedang Diverifikasi Super Admin"
                : kunjungan.status === "DIBATALKAN"
                  ? "Kunjungan Dibatalkan"
                  : "Laporan Kunjungan Sudah Terkirim"}
          </div>
          <p className="mt-1 text-xs text-slate-700">
            {isMenungguCustomer
              ? `Data customer "${kunjungan.customerNama}" sudah dikirim ke Super Admin. Setelah disetujui (OK), form absen GPS & foto akan langsung terbuka.`
              : isMenungguBatal
                ? "Pantau keputusan Super Admin di halaman Riwayat."
                : kunjungan.catatanVerifikasi
                  ? kunjungan.catatanVerifikasi
                  : "Data absen & laporan terkunci agar audit lapangan tetap akurat."}
          </p>
          {isMenungguCustomer && (
            <button
              type="button"
              onClick={() => router.refresh()}
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm active:scale-95"
            >
              Cek Status Verifikasi (Refresh)
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          href="/sales"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600"
        >
          <ArrowLeft size={15} /> Kembali
        </Link>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold text-slate-500">
            {kunjungan.nomorKunjungan}
          </span>
          <button
            type="button"
            onClick={() => {
              setBatalErr(null);
              setBatalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 active:scale-95"
          >
            <XCircle size={13} /> Ajukan Batal
          </button>
        </div>
      </div>

      {kunjungan.catatanVerifikasi && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-950">
          <AlertCircle size={15} className="mt-0.5 shrink-0 text-amber-600" />
          <div>
            <div className="font-bold">Arahan Super Admin:</div>
            <div className="mt-0.5">{kunjungan.catatanVerifikasi}</div>
          </div>
        </div>
      )}

      {/* Info Customer */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            {KATEGORI_LABEL[kunjungan.kategori]}
          </span>
          {kunjungan.sumber === "DADAKAN" && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              Dadakan
            </span>
          )}
        </div>
        <h1 className="mt-2 text-lg font-bold text-slate-900">
          {kunjungan.customerNama}
        </h1>
        <p className="text-xs text-slate-500">
          {kunjungan.customerWilayah}
          {kunjungan.customerAlamat ? ` · ${kunjungan.customerAlamat}` : ""}
        </p>
        {kunjungan.catatanJadwal && (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Catatan jadwal: {kunjungan.catatanJadwal}
          </p>
        )}
      </div>

      {/* LANGKAH 1: CHECK-IN LOKASI (WAJIB SEMUA KATEGORI) */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-2">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            Langkah 1 · Absen di Lokasi Customer
          </div>
          <p className="text-[11px] text-slate-500">
            Kunci titik GPS (Shareloc) &amp; ambil foto langsung dari kamera HP.
          </p>
        </div>

        {/* Shareloc GPS */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">
            Shareloc / Koordinat GPS *
          </div>
          {coords ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 size={15} /> Lokasi GPS Terkunci
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-emerald-700">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  {coords.acc ? ` (±${Math.round(coords.acc)}m)` : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={ambilGps}
                className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 shadow-2xs"
              >
                Perbarui
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={gpsLoading}
              onClick={ambilGps}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
            >
              {gpsLoading ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Mengunci Sinyal GPS...
                </>
              ) : (
                <>
                  <MapPin size={18} />
                  Ambil Lokasi GPS Sekarang
                </>
              )}
            </button>
          )}
          {gpsErr && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {gpsErr}
            </p>
          )}
        </div>

        {/* Foto Realtime Lokasi */}
        <SalesCameraPhoto
          label="Foto Realtime di Lokasi Customer"
          jenis="lokasi"
          value={fotoLokasiUrl}
          onChange={setFotoLokasiUrl}
          salesNama={salesNama}
          customerNama={kunjungan.customerNama}
          coords={coords ? { lat: coords.lat, lng: coords.lng } : null}
        />
      </section>

      {/* LANGKAH 2: DETAIL SESUAI KATEGORI */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="border-b border-slate-100 pb-2">
          <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">
            Langkah 2 · Laporan {KATEGORI_LABEL[kunjungan.kategori]}
          </div>
        </div>

        {/* === KHUSUS TRIAL === */}
        {kunjungan.kategori === "TRIAL" && (
          <div className="space-y-4">
            {hasAdminTrialItems ? (
              <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3.5">
                <div className="text-[11px] font-bold uppercase text-purple-800">
                  Barang Trial yang Dibawa (Dari Jadwal Kantor)
                </div>
                <ul className="mt-2 divide-y divide-purple-200/70 text-xs">
                  {kunjungan.trialItems.map((ti) => (
                    <li
                      key={ti.id}
                      className="flex items-center justify-between py-1.5"
                    >
                      <span className="font-semibold text-slate-800">
                        {ti.namaBarang}
                      </span>
                      <span className="rounded-lg bg-purple-100 px-2 py-0.5 font-mono font-bold text-purple-900">
                        {ti.qty.toLocaleString("id-ID")} {ti.satuan}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Barang yang Dibawa &amp; Quantity *
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setTrialItems((prev) => [
                        ...prev,
                        { barangKey: "", qtyStr: "1" },
                      ])
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700"
                  >
                    <Plus size={13} /> Tambah Barang
                  </button>
                </div>

                {trialItems.map((row, idx) => {
                  const selectedB = barangTrialList.find(
                    (b) => b.key === row.barangKey
                  );
                  return (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">
                          Barang #{idx + 1}
                        </span>
                        {trialItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setTrialItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-red-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <SearchableSelect
                        options={barangTrialOptions}
                        value={row.barangKey}
                        onChange={(val) =>
                          setTrialItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, barangKey: val } : it
                            )
                          )
                        }
                        placeholder="Ketik kode atau nama barang trial..."
                        emptyText="Barang trial tidak ditemukan."
                        inputClassName="h-11 text-xs font-semibold"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.qtyStr}
                          onChange={(e) => {
                            const cleaned = e.target.value
                              .replace(",", ".")
                              .replace(/[^0-9.]/g, "")
                              .replace(/(\..*)\./g, "$1");
                            setTrialItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, qtyStr: cleaned } : it
                              )
                            );
                          }}
                          required
                          className="h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm font-bold"
                          placeholder="Qty"
                        />
                        <span className="rounded-xl bg-slate-200 px-3 py-2.5 text-xs font-bold text-slate-700">
                          {selectedB?.satuan ?? "Satuan"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <SalesCameraPhoto
              label="Foto Hasil Trial"
              jenis="trial"
              value={fotoHasilTrialUrl}
              onChange={setFotoHasilTrialUrl}
              salesNama={salesNama}
              customerNama={kunjungan.customerNama}
              coords={coords ? { lat: coords.lat, lng: coords.lng } : null}
            />
          </div>
        )}

        {/* === KHUSUS PENAWARAN HARGA === */}
        {kunjungan.kategori === "PENAWARAN" && (
          <div className="space-y-4">
            {/* Kartu Surat Penawaran yang Dibawa */}
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase text-orange-800">
                    Surat Penawaran Dibawa
                  </div>
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {kunjungan.nomorPenawaran ?? "Belum tertaut"}
                    {kunjungan.pajakPersenPenawaran > 0 && (
                      <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 font-sans text-[10px] font-bold text-sky-800">
                        Incl. PPN
                      </span>
                    )}
                  </div>
                </div>
                {kunjungan.penawaranId && (
                  <a
                    href={`/api/penawaran/${kunjungan.penawaranId}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                  >
                    <FileText size={13} /> Buka PDF <ExternalLink size={11} />
                  </a>
                )}
              </div>

              {kunjungan.penawaranItems.length > 0 && (
                <ul className="mt-2.5 divide-y divide-orange-200/70 border-t border-orange-200/70 pt-2 text-xs">
                  {kunjungan.penawaranItems.map((it) => (
                    <li
                      key={it.id}
                      className="flex items-center justify-between py-1.5"
                    >
                      <span className="font-medium text-slate-800">
                        {it.namaBarang} ({it.qty} {it.satuan})
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatRupiah(it.hargaSatuanAkhir)}/{it.satuan}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Pilihan Hasil: Langsung ACC vs Ada Nego */}
            <div>
              <div className="mb-1.5 text-xs font-semibold text-slate-700">
                Hasil Penawaran dari Customer *
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setHasilPenawaran("LANGSUNG_ACC")}
                  className={cn(
                    "min-h-[48px] rounded-xl border px-3 py-2.5 text-xs font-bold transition",
                    hasilPenawaran === "LANGSUNG_ACC"
                      ? "border-emerald-700 bg-emerald-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700"
                  )}
                >
                  ✅ Langsung ACC
                </button>
                <button
                  type="button"
                  onClick={() => setHasilPenawaran("ADA_NEGO")}
                  className={cn(
                    "min-h-[48px] rounded-xl border px-3 py-2.5 text-xs font-bold transition",
                    hasilPenawaran === "ADA_NEGO"
                      ? "border-orange-600 bg-orange-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700"
                  )}
                >
                  🤝 Ada Negosiasi
                </button>
              </div>
            </div>

            {/* Form Kolom Nego jika ADA_NEGO */}
            {hasilPenawaran === "ADA_NEGO" && (
              <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50/70 p-3.5">
                <div className="text-xs font-bold text-amber-950">
                  Isi Harga Negosiasi Customer (Wajib Verifikasi Super Admin)
                </div>

                {kunjungan.penawaranItems.map((it) => (
                  <div
                    key={it.id}
                    className="space-y-1 rounded-xl border border-amber-200 bg-white p-3"
                  >
                    <div className="text-xs font-bold text-slate-900">
                      {it.namaBarang}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Harga Awal (PDF): {formatRupiah(it.hargaSatuanAkhir)}/{it.satuan}
                      {kunjungan.pajakPersenPenawaran > 0 ? " (Incl. PPN)" : ""} · Qty{" "}
                      {it.qty} {it.satuan}
                    </div>
                    <label className="mt-1 block text-[11px] font-semibold text-orange-800">
                      Harga Nego Customer per {it.satuan}
                      {kunjungan.pajakPersenPenawaran > 0 ? " — Incl. PPN" : ""} (Rp) *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={negoPrices[it.id] ?? ""}
                      placeholder="Contoh: 11000"
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^0-9]/g, "");
                        setNegoPrices((prev) => ({
                          ...prev,
                          [it.id]: cleaned,
                        }));
                      }}
                      required
                      className="h-11 w-full rounded-xl border border-orange-300 bg-white px-3 font-mono text-sm font-bold text-orange-900"
                    />
                  </div>
                ))}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-950">
                    Catatan / Syarat Negosiasi Customer
                  </label>
                  <textarea
                    rows={2}
                    value={catatanNego}
                    onChange={(e) => setCatatanNego(e.target.value)}
                    placeholder="Contoh: Customer minta turun harga dengan syarat ambil rutin 2 drum/bulan..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            <SalesCameraPhoto
              label="Foto Bukti Penawaran / Pertemuan"
              jenis="penawaran"
              value={fotoPenawaranUrl}
              onChange={setFotoPenawaranUrl}
              salesNama={salesNama}
              customerNama={kunjungan.customerNama}
              coords={coords ? { lat: coords.lat, lng: coords.lng } : null}
            />
          </div>
        )}

        {/* Keterangan (Wajib Semua Kategori) */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {kunjungan.kategori === "TRIAL"
              ? "Keterangan Hasil Trial *"
              : "Keterangan Kunjungan *"}
          </label>
          <textarea
            rows={3}
            required
            value={keteranganHasil}
            onChange={(e) => setKeteranganHasil(e.target.value)}
            placeholder={
              kunjungan.kategori === "TRIAL"
                ? "Ceritakan hasil uji coba produk di lokasi customer..."
                : kunjungan.kategori === "PENAWARAN"
                  ? "Catat tanggapan customer, nama PIC yang ditemui, tindak lanjut..."
                  : "Catat hasil kunjungan, nama PIC yang ditemui, peluang order..."
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </section>

      {submitErr && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{submitErr}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={pendingSubmit}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-md transition active:scale-[0.99] disabled:opacity-60"
      >
        <Send size={16} />
        {pendingSubmit
          ? "Mengirim Laporan..."
          : kunjungan.kategori === "PENAWARAN" && hasilPenawaran === "ADA_NEGO"
            ? "Kirim Pengajuan Nego ke Super Admin"
            : "Kirim Laporan Kunjungan"}
      </button>

      <button
        type="button"
        onClick={() => {
          setBatalErr(null);
          setBatalOpen(true);
        }}
        className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-white text-xs font-bold text-red-700 transition active:scale-[0.99]"
      >
        <XCircle size={15} />
        Kunjungan Batal? Ajukan Pembatalan ke Super Admin
      </button>
    </form>

    {/* Modal Pengajuan Batal Kunjungan (Wajib Alasan + Foto Bukti) */}
    {batalOpen && (
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
        onClick={() => setBatalOpen(false)}
      >
        <div
          className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Ajukan Pembatalan Kunjungan
              </h2>
              <p className="text-[11px] text-slate-500">
                {KATEGORI_LABEL[kunjungan.kategori]} · {kunjungan.customerNama}.
                Wajib diverifikasi Super Admin terlebih dahulu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBatalOpen(false)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleAjukanBatal} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alasan Pembatalan *
              </label>
              <textarea
                rows={3}
                required
                value={alasanBatal}
                onChange={(e) => setAlasanBatal(e.target.value)}
                placeholder="Contoh: PIC customer mendadak dinas luar dan minta reschedule minggu depan, atau pabrik tutup..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-red-500 focus:outline-none"
              />
            </div>

            <SalesCameraPhoto
              label="Bukti Pembatalan (Chat WA / Lokasi)"
              jenis="batal"
              allowGallery
              value={fotoBuktiBatalUrl}
              onChange={setFotoBuktiBatalUrl}
              salesNama={salesNama}
              customerNama={kunjungan.customerNama}
              coords={coords ? { lat: coords.lat, lng: coords.lng } : null}
            />

            {batalErr && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {batalErr}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBatalOpen(false)}
                className="flex h-11 flex-1 items-center justify-center rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={pendingBatal}
                className="flex h-11 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-red-600 text-xs font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
              >
                <XCircle size={15} />
                {pendingBatal
                  ? "Mengirim..."
                  : "Kirim Pengajuan Batal"}
              </button>
            </div>
          </form>
        </div>
      </div>
    )}
    </>
  );
}
