"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Package,
  ShieldCheck,
  User,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils/cn";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { verifikasiBatalSales, verifikasiNegoSales } from "../actions";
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

export function VerifikasiKunjunganDetail({
  item,
  isSuperAdmin,
}: {
  item: KunjunganSalesDTO;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [catatan, setCatatan] = useState("");
  const [batalkanSph, setBatalkanSph] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fotoModal, setFotoModal] = useState<{ url: string; title: string } | null>(
    null
  );

  const isNego = item.status === "MENUNGGU_VERIFIKASI_NEGO";
  const isBatal = item.status === "MENUNGGU_VERIFIKASI_BATAL";
  const ppnMult =
    item.pajakPersenPenawaran > 0 ? 1 + item.pajakPersenPenawaran / 100 : 1;

  // Input terpisah khusus Verifikasi Nego: Harga Setelah Markup & CRN
  const [hargaNonCrnAcc, setHargaNonCrnAcc] = useState<Record<string, string>>(
    () => {
      const m: Record<string, string> = {};
      for (const ni of item.negoItems) {
        const negoDpp = ni.hargaNegoPerSatuan / ppnMult;
        const crnAwal = ni.crnPerUnit ?? 0;
        m[ni.id] = String(Math.max(0, Math.round(negoDpp - crnAwal)));
      }
      return m;
    }
  );

  const [crnAcc, setCrnAcc] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    for (const ni of item.negoItems) {
      m[ni.id] = String(Math.max(0, Math.round(ni.crnPerUnit ?? 0)));
    }
    return m;
  });

  const parseAngka = (rawStr: string | undefined) => {
    const raw = (rawStr ?? "").replace(/[^0-9]/g, "");
    return raw === "" ? 0 : Number(raw);
  };

  const terapkanPotongCrnDulu = (ni: KunjunganSalesDTO["negoItems"][number]) => {
    const awalDpp = ni.hargaAwalPerSatuan / ppnMult;
    const negoDpp = ni.hargaNegoPerSatuan / ppnMult;
    const crnAwal = Math.max(0, ni.crnPerUnit ?? 0);
    const nonCrnAwal = Math.max(0, awalDpp - crnAwal);
    const selisihTurun = Math.max(0, awalDpp - negoDpp);
    const crnBaru = Math.max(0, Math.round(crnAwal - selisihTurun));
    const nonCrnBaru =
      selisihTurun <= crnAwal
        ? Math.round(nonCrnAwal)
        : Math.max(0, Math.round(negoDpp - crnBaru));
    setHargaNonCrnAcc((prev) => ({ ...prev, [ni.id]: String(nonCrnBaru) }));
    setCrnAcc((prev) => ({ ...prev, [ni.id]: String(crnBaru) }));
  };

  const terapkanPotongMarkupDulu = (
    ni: KunjunganSalesDTO["negoItems"][number]
  ) => {
    const negoDpp = ni.hargaNegoPerSatuan / ppnMult;
    const crnAwal = Math.max(0, Math.round(ni.crnPerUnit ?? 0));
    const nonCrnBaru = Math.max(0, Math.round(negoDpp - crnAwal));
    setHargaNonCrnAcc((prev) => ({ ...prev, [ni.id]: String(nonCrnBaru) }));
    setCrnAcc((prev) => ({ ...prev, [ni.id]: String(crnAwal) }));
  };

  const prosesNego = (keputusan: "SETUJUI" | "TOLAK") => {
    setErr(null);
    if (keputusan === "SETUJUI") {
      for (const ni of item.negoItems) {
        const nonCrn = parseAngka(hargaNonCrnAcc[ni.id]);
        const crn = parseAngka(crnAcc[ni.id]);
        const totalPdf = toMoney((nonCrn + crn) * ppnMult);
        if (totalPdf <= 0) {
          setErr(
            `Total harga disetujui untuk ${ni.namaBarang} harus lebih dari Rp 0.`
          );
          return;
        }
      }
    }
    startTransition(async () => {
      const res = await verifikasiNegoSales({
        kunjunganId: item.id,
        keputusan,
        catatanVerifikasi: catatan,
        itemsDisetujui:
          keputusan === "SETUJUI"
            ? item.negoItems.map((ni) => {
                const nonCrn = parseAngka(hargaNonCrnAcc[ni.id]);
                const crn = parseAngka(crnAcc[ni.id]);
                const totalPdf = toMoney((nonCrn + crn) * ppnMult);
                return {
                  negoItemId: ni.id,
                  hargaDisetujuiSatuan: totalPdf,
                  crnDisetujuiPerUnit: crn,
                };
              })
            : undefined,
      });
      if (!res.success) {
        setErr(res.error ?? "Gagal memproses verifikasi negosiasi.");
        return;
      }
      router.push("/kunjungan-sales?tab=verifikasi");
      router.refresh();
    });
  };

  const prosesBatal = (keputusan: "SETUJUI_BATAL" | "TOLAK_BATAL") => {
    setErr(null);
    startTransition(async () => {
      const res = await verifikasiBatalSales({
        kunjunganId: item.id,
        keputusan,
        catatanVerifikasi: catatan,
        batalkanSph: keputusan === "SETUJUI_BATAL" ? batalkanSph : false,
      });
      if (!res.success) {
        setErr(res.error ?? "Gagal memproses verifikasi batal.");
        return;
      }
      router.push("/kunjungan-sales?tab=verifikasi");
      router.refresh();
    });
  };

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

  return (
    <div className="max-w-6xl space-y-6">
      {/* Header Atas */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/kunjungan-sales?tab=verifikasi"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={14} /> Kembali ke Antrian Verifikasi Sales
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-2xl font-bold text-slate-900">
              {item.nomorKunjungan}
            </h1>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                badgeKategoriCls(item.kategori)
              )}
            >
              {KATEGORI_LABEL[item.kategori]}
            </span>
            <span
              className={cn(
                "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                badgeStatusCls(item.status)
              )}
            >
              {STATUS_KUNJUNGAN_LABEL[item.status] ?? item.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isNego
              ? "Tinjau pengajuan negosiasi harga customer, atur Harga Setelah Markup & CRN, lalu setujui atau tolak."
              : isBatal
                ? "Tinjau alasan dan foto bukti pembatalan kunjungan lapangan dari sales."
                : "Ringkasan detail kunjungan & status verifikasi."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {item.penawaranId && (
            <>
              <Link href={`/penawaran/${item.penawaranId}`}>
                <Button variant="outline">
                  <FileText size={15} /> Detail Lengkap SPH
                </Button>
              </Link>
              <a
                href={`/api/penawaran/${item.penawaranId}/pdf`}
                target="_blank"
                rel="noreferrer"
              >
                <Button>
                  <FileText size={15} /> Buka PDF SPH <ExternalLink size={12} />
                </Button>
              </a>
            </>
          )}
        </div>
      </div>

      {/* Info Ringkasan Kunjungan */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
            <User size={13} /> Sales &amp; Sumber
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {item.salesNama}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {item.sumber === "DADAKAN" ? "Dadakan (Input Sales)" : "Jadwal Kantor"}{" "}
            · oleh {item.dibuatOlehNama}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
            <MapPin size={13} /> Customer
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {item.customerNama}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {item.customerWilayah}
            {item.customerAlamat ? ` — ${item.customerAlamat}` : ""}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
            <Calendar size={13} /> Jadwal &amp; Check-in
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900">
            {item.tanggalJadwal}
          </div>
          <div className="mt-0.5 flex items-center gap-1 font-mono text-xs text-slate-500">
            <Clock size={11} /> {item.checkinAtLabel ?? "Belum check-in"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-400">
            <MapPin size={13} /> Lokasi GPS Lapangan
          </div>
          {item.latitude !== null && item.longitude !== null ? (
            <div className="mt-1">
              <a
                href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sm font-bold text-emerald-700 hover:underline"
              >
                Buka Google Maps <ExternalLink size={12} />
              </a>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
                {item.akurasiMeter !== null
                  ? ` (±${Math.round(item.akurasiMeter)}m)`
                  : ""}
              </div>
            </div>
          ) : (
            <div className="mt-1 text-xs text-slate-400">Belum ada data GPS</div>
          )}
        </div>
      </section>

      {/* Catatan Jadwal / Barang Trial */}
      {(item.catatanJadwal || item.trialItems.length > 0) && (
        <section className="grid gap-4 sm:grid-cols-2">
          {item.catatanJadwal && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div className="font-bold uppercase text-slate-400">
                Catatan Jadwal
              </div>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-800">
                {item.catatanJadwal}
              </p>
            </div>
          )}
          {item.trialItems.length > 0 && (
            <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold uppercase text-purple-900">
                <Package size={13} /> Barang Trial ({item.trialItems.length})
              </div>
              <ul className="mt-1.5 space-y-1 text-purple-950">
                {item.trialItems.map((t) => (
                  <li key={t.id}>
                    • <b>{t.namaBarang}</b> — {t.qty} {t.satuan}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* === PANEL VERIFIKASI NEGOSIASI HARGA (FULL WIDTH, SUPER ADMIN) === */}
      {isNego && isSuperAdmin && (
        <section className="overflow-hidden rounded-2xl border border-amber-300 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/80 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-950">
                Verifikasi Negosiasi Harga — {item.nomorPenawaran ?? "SPH"}
              </h2>
              <p className="text-xs text-amber-800">
                Atur <b>Harga Setelah Markup</b> &amp; <b>CRN</b> secara terpisah. Perubahan langsung memperbarui SPH &amp; mencatat riwayat perubahan.
              </p>
            </div>
            {item.pajakPersenPenawaran > 0 && (
              <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-900">
                SPH Include PPN {item.pajakPersenPenawaran}%
              </span>
            )}
          </div>

          <div className="space-y-4 p-5">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-900 text-[11px] uppercase text-white">
                  <tr>
                    <th className="px-4 py-3">Barang &amp; Modal</th>
                    <th className="px-4 py-3 text-right">
                      SPH Awal / Nego Cust
                      {item.pajakPersenPenawaran > 0 && (
                        <div className="text-[9px] font-normal normal-case text-sky-300">
                          Incl. PPN {item.pajakPersenPenawaran}%
                        </div>
                      )}
                    </th>
                    <th className="px-4 py-3 text-right">
                      Harga Setelah Markup
                      <div className="text-[9px] font-normal normal-case text-slate-300">
                        {item.pajakPersenPenawaran > 0
                          ? "Sebelum PPN (Non-CRN)"
                          : "Rp / satuan (Non-CRN)"}
                      </div>
                    </th>
                    <th className="px-4 py-3 text-right">
                      CRN / Satuan
                      <div className="text-[9px] font-normal normal-case text-slate-300">
                        {item.pajakPersenPenawaran > 0
                          ? "Sebelum PPN (Bisa diubah)"
                          : "Rp / satuan (Bisa diubah)"}
                      </div>
                    </th>
                    <th className="px-4 py-3 text-right">
                      Total ACC ke Cust
                      {item.pajakPersenPenawaran > 0 && (
                        <div className="text-[9px] font-normal normal-case text-sky-300">
                          Basis PDF (Incl. PPN {item.pajakPersenPenawaran}%)
                        </div>
                      )}
                    </th>
                    <th className="px-4 py-3 text-right">
                      Keuntungan &amp; Markup
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {item.negoItems.map((ni) => {
                    const hargaNonCrnVal = parseAngka(hargaNonCrnAcc[ni.id]);
                    const crnVal = parseAngka(crnAcc[ni.id]);
                    const subtotalDpp = toMoney(hargaNonCrnVal + crnVal);
                    const hFinalPdf = toMoney(subtotalDpp * ppnMult);
                    const selisihNego = toMoney(hFinalPdf - ni.hargaNegoPerSatuan);

                    const modalNonCrn = toMoney(
                      ni.hppTerbaru + ni.ongkirPerSatuan + ni.biayaKemasanPerUnit
                    );
                    const marginUnit = toMoney(hargaNonCrnVal - modalNonCrn);
                    const marginTotal = toMoney(marginUnit * ni.qty);
                    const totalCrn = toMoney(crnVal * ni.qty);

                    const netBarangSnap =
                      hargaNonCrnVal - ni.ongkirPerSatuan - ni.biayaKemasanPerUnit;
                    const markupPersenBaru =
                      ni.hppSnapshot > 0
                        ? Number(
                            (
                              ((netBarangSnap - ni.hppSnapshot) / ni.hppSnapshot) *
                              100
                            ).toFixed(1)
                          )
                        : 0;
                    const persenUntung =
                      modalNonCrn > 0
                        ? Number(((marginUnit / modalNonCrn) * 100).toFixed(1))
                        : 0;
                    const isRugi = marginUnit <= 0;
                    const isTipis = !isRugi && persenUntung < 5;

                    const hargaAwalDpp = toMoney(ni.hargaAwalPerSatuan / ppnMult);
                    const nonCrnAwal = Math.max(
                      0,
                      toMoney(hargaAwalDpp - ni.crnPerUnit)
                    );

                    return (
                      <tr
                        key={ni.id}
                        className={cn("align-top", isRugi && "bg-red-50/60")}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {ni.namaBarang}{" "}
                            <span className="font-mono font-normal text-slate-500">
                              ({ni.qty.toLocaleString("id-ID")} {ni.satuan})
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-slate-700">
                            HPP: <b>{formatRupiah(ni.hppTerbaru)}</b>
                            {ni.hppTerbaru !== ni.hppSnapshot && (
                              <span className="ml-1 text-[10px] text-amber-700">
                                (Snap: {formatRupiah(ni.hppSnapshot)})
                              </span>
                            )}
                          </div>
                          {(ni.ongkirPerSatuan > 0 ||
                            ni.biayaKemasanPerUnit > 0) && (
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              {ni.ongkirPerSatuan > 0
                                ? `Ongkir ${formatRupiah(ni.ongkirPerSatuan)} `
                                : ""}
                              {ni.biayaKemasanPerUnit > 0
                                ? `Kemasan ${formatRupiah(ni.biayaKemasanPerUnit)}`
                                : ""}
                            </div>
                          )}
                          {ni.crnPerUnit > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => terapkanPotongCrnDulu(ni)}
                                className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-800 hover:bg-indigo-100"
                              >
                                Potong CRN dulu
                              </button>
                              <button
                                type="button"
                                onClick={() => terapkanPotongMarkupDulu(ni)}
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Potong Markup dulu
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono">
                          <div className="text-[11px] text-slate-500">
                            Awal: {formatRupiah(ni.hargaAwalPerSatuan)}
                          </div>
                          <div className="mt-0.5 text-xs font-bold text-orange-700">
                            Nego: {formatRupiah(ni.hargaNegoPerSatuan)}
                          </div>
                          {item.pajakPersenPenawaran > 0 && (
                            <div className="mt-0.5 text-[10px] text-slate-400">
                              Nego DPP:{" "}
                              {formatRupiah(toMoney(ni.hargaNegoPerSatuan / ppnMult))}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={hargaNonCrnAcc[ni.id] ?? ""}
                            placeholder="0"
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9]/g, "");
                              setHargaNonCrnAcc((prev) => ({
                                ...prev,
                                [ni.id]: cleaned,
                              }));
                            }}
                            className="w-32 rounded-lg border border-slate-300 px-2.5 py-2 text-right font-mono text-xs font-bold text-slate-900 focus:border-slate-900 focus:outline-none"
                          />
                          <div className="mt-1 font-mono text-[10px] text-slate-500">
                            Awal: {formatRupiah(nonCrnAwal)}
                          </div>
                          <div className="font-mono text-[10px] font-semibold text-indigo-700">
                            Markup: {markupPersenBaru > 0 ? "+" : ""}
                            {markupPersenBaru.toLocaleString("id-ID", {
                              minimumFractionDigits: 1,
                              maximumFractionDigits: 1,
                            })}
                            %
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={crnAcc[ni.id] ?? ""}
                            placeholder="0"
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9]/g, "");
                              setCrnAcc((prev) => ({
                                ...prev,
                                [ni.id]: cleaned,
                              }));
                            }}
                            className="w-28 rounded-lg border border-indigo-300 bg-indigo-50/30 px-2.5 py-2 text-right font-mono text-xs font-bold text-indigo-950 focus:border-indigo-700 focus:outline-none"
                          />
                          <div className="mt-1 font-mono text-[10px] text-slate-500">
                            Awal: {formatRupiah(ni.crnPerUnit)}
                          </div>
                          {totalCrn > 0 && (
                            <div className="font-mono text-[10px] text-indigo-700">
                              Total CRN: {formatRupiah(totalCrn)}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono">
                          <div className="text-sm font-bold text-slate-900">
                            {formatRupiah(hFinalPdf)}
                          </div>
                          {item.pajakPersenPenawaran > 0 && (
                            <div className="text-[10px] text-slate-500">
                              DPP: {formatRupiah(subtotalDpp)}
                            </div>
                          )}
                          <div className="mt-1">
                            {Math.abs(selisihNego) <= 1 ? (
                              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 font-sans text-[10px] font-bold text-emerald-800">
                                ✓ Pas dgn Nego
                              </span>
                            ) : selisihNego > 1 ? (
                              <span className="inline-block rounded-full bg-sky-100 px-2 py-0.5 font-sans text-[10px] font-semibold text-sky-800">
                                +{formatRupiah(selisihNego)} di atas nego
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[10px] font-semibold text-amber-800">
                                −{formatRupiah(Math.abs(selisihNego))} di bawah nego
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right font-mono">
                          <div className="flex items-center justify-end gap-1.5">
                            <span
                              className={cn(
                                "font-bold",
                                isRugi
                                  ? "text-red-700"
                                  : isTipis
                                    ? "text-amber-700"
                                    : "text-emerald-700"
                              )}
                            >
                              {isRugi ? "⚠️ RUGI " : "+"}
                              {formatRupiah(marginUnit)}/{ni.satuan}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                                isRugi
                                  ? "bg-red-100 text-red-700"
                                  : isTipis
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-800"
                              )}
                            >
                              {persenUntung > 0 ? "+" : ""}
                              {persenUntung.toLocaleString("id-ID", {
                                minimumFractionDigits: 1,
                                maximumFractionDigits: 1,
                              })}
                              %
                            </span>
                          </div>
                          <div
                            className={cn(
                              "mt-1 text-[10px]",
                              isRugi
                                ? "text-red-600"
                                : isTipis
                                  ? "text-amber-600"
                                  : "text-emerald-600"
                            )}
                          >
                            Untung bersih: {marginTotal >= 0 ? "+" : ""}
                            {formatRupiah(marginTotal)}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {(item.catatanNego || item.keteranganHasil) && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                {item.catatanNego && (
                  <div>
                    <span className="font-semibold text-slate-900">
                      Catatan Nego Sales:{" "}
                    </span>
                    {item.catatanNego}
                  </div>
                )}
                {item.keteranganHasil && (
                  <div className="mt-1">
                    <span className="font-semibold text-slate-900">
                      Keterangan Lapangan:{" "}
                    </span>
                    {item.keteranganHasil}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label className="text-xs">
                  Catatan Keputusan untuk Sales (opsional)
                </Label>
                <Input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: ACC harga & CRN sesuai kesepakatan, atau Tolak karena di bawah HPP..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => prosesNego("TOLAK")}
                  className="border-red-300 text-red-700 hover:bg-red-50"
                >
                  <XCircle size={15} /> Tolak Nego &amp; Batalkan SPH
                </Button>
                <Button
                  type="button"
                  disabled={pending}
                  onClick={() => prosesNego("SETUJUI")}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 size={15} />
                  {pending ? "Memproses..." : "Setujui Nego & Jadikan DEAL"}
                </Button>
              </div>
            </div>

            {err && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {err}
              </p>
            )}
          </div>
        </section>
      )}

      {/* === PANEL VERIFIKASI PEMBATALAN KUNJUNGAN (FULL WIDTH) === */}
      {isBatal && (
        <section className="overflow-hidden rounded-2xl border border-red-300 bg-white shadow-sm">
          <div className="border-b border-red-200 bg-red-50/80 px-5 py-3.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-red-900">
              Verifikasi Pengajuan Pembatalan Kunjungan
            </h2>
            <p className="text-xs text-red-800">
              Diajukan pada {item.diajukanBatalAtLabel ?? "—"} oleh{" "}
              <b>{item.salesNama}</b>.
            </p>
          </div>

          <div className="space-y-4 p-5">
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 text-sm text-red-950">
              <div className="text-xs font-bold uppercase text-red-800">
                Alasan Pembatalan dari Sales
              </div>
              <p className="mt-1 whitespace-pre-line">
                {item.alasanBatal || "—"}
              </p>
            </div>

            {item.penawaranId && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={batalkanSph}
                  onChange={(e) => setBatalkanSph(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  <b>Sekalian ubah status SPH {item.nomorPenawaran} menjadi BATAL</b>{" "}
                  (biarkan tidak dicentang jika SPH masih ingin dijadwalkan ulang ke
                  sales lain / hari lain).
                </span>
              </label>
            )}

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Label className="text-xs">
                  Catatan Keputusan / Arahan untuk Sales (opsional)
                </Label>
                <Input
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: ACC batal, reschedule minggu depan — atau Tolak, hubungi PIC pengganti..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => prosesBatal("TOLAK_BATAL")}
                  className="border-slate-300 text-slate-800 hover:bg-slate-50"
                >
                  <CheckCircle2 size={15} /> Tolak Batal (Kembalikan ke Jadwal)
                </Button>
                <Button
                  type="button"
                  disabled={pending}
                  onClick={() => prosesBatal("SETUJUI_BATAL")}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  <XCircle size={15} />
                  {pending ? "Memproses..." : "Setujui Pembatalan"}
                </Button>
              </div>
            </div>

            {err && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {err}
              </p>
            )}
          </div>
        </section>
      )}

      {/* === JIKA SUDAH DIPROSES === */}
      {!isNego && !isBatal && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-950">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck size={18} className="text-emerald-700" />
            <span>
              Status Kunjungan:{" "}
              {STATUS_KUNJUNGAN_LABEL[item.status] ?? item.status}
            </span>
          </div>
          {item.verifikatorNama && (
            <p className="mt-1 text-xs text-emerald-800">
              Diproses oleh <b>{item.verifikatorNama}</b>
              {item.verifiedAtLabel ? ` pada ${item.verifiedAtLabel}` : ""}.
            </p>
          )}
          {item.catatanVerifikasi && (
            <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-700">
              <b>Catatan Verifikasi:</b> {item.catatanVerifikasi}
            </p>
          )}
        </section>
      )}

      {/* Galeri Foto Bukti Lapangan */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
            <Camera size={16} className="text-emerald-700" />
            Foto Bukti Lapangan ({fotoList.length})
          </div>
          {fotoList.length > 0 && (
            <span className="text-xs text-slate-400">
              Klik foto untuk perbesar
            </span>
          )}
        </div>

        {fotoList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-xs text-slate-400">
            Belum ada foto bukti yang terlampir.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {fotoList.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() =>
                  setFotoModal({
                    url: f.url,
                    title: `${f.label} — ${item.customerNama}`,
                  })
                }
                className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-left transition hover:border-emerald-400 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={f.url}
                    alt={f.label}
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />
                  <span className="absolute bottom-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white">
                    <ZoomIn size={14} />
                  </span>
                </div>
                <div className="truncate px-3 py-2 text-xs font-semibold text-slate-800">
                  {f.label}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Lightbox Foto */}
      {fotoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setFotoModal(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="text-sm font-semibold text-slate-900">
                {fotoModal.title}
              </div>
              <button
                type="button"
                onClick={() => setFotoModal(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fotoModal.url}
              alt={fotoModal.title}
              className="max-h-[80vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
