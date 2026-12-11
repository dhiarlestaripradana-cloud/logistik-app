"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  MapPin,
  Camera,
  Printer,
  Calendar,
  AlertTriangle,
  FileText,
  Eye,
  X,
  Trash2,
  ArrowRight,
  Ban,
  BadgePercent,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import type { SalesOptionDTO } from "@/modules/sales-user/queries";
import type { PendingCustomerDTO } from "@/modules/customer/queries";
import { VerifikasiCustomerBaruSection } from "@/modules/customer/components/verifikasi-customer-baru";
import { KunjunganDetailModal } from "./kunjungan-detail-modal";
import {
  batalkanJadwalSales,
  buatJadwalSalesBatch,
} from "../actions";
import type {
  KunjunganSalesDTO,
  OpsiBarangTrialDTO,
  OpsiCustomerSalesDTO,
  OpsiPenawaranCustomerDTO,
} from "../queries";
import {
  KATEGORI_LABEL,
  STATUS_KUNJUNGAN_LABEL,
  type KategoriKunjungan,
} from "../schema";

function badgeKategoriCls(k: KategoriKunjungan) {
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

export function KunjunganSalesAdmin({
  initialTab,
  kunjunganList,
  pendingCustomers = [],
  salesList,
  customers,
  penawaranList,
  barangTrialList,
  isSuperAdmin,
  defaultTanggal,
  filter,
}: {
  initialTab: "monitoring" | "verifikasi";
  kunjunganList: KunjunganSalesDTO[];
  pendingCustomers?: PendingCustomerDTO[];
  salesList: SalesOptionDTO[];
  customers: OpsiCustomerSalesDTO[];
  penawaranList: OpsiPenawaranCustomerDTO[];
  barangTrialList: OpsiBarangTrialDTO[];
  isSuperAdmin: boolean;
  defaultTanggal: string;
  filter: {
    dari?: string;
    sampai?: string;
    salesId?: string;
    kategori?: string;
    status?: string;
  };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"monitoring" | "verifikasi">(initialTab);
  const [modalJadwal, setModalJadwal] = useState(false);
  const [detailItem, setDetailItem] = useState<KunjunganSalesDTO | null>(null);
  const [fotoModal, setFotoModal] = useState<{ url: string; title: string } | null>(
    null
  );

  type TujuanRow = {
    customerId: string;
    kategori: KategoriKunjungan;
    penawaranId: string;
    trialItems: Array<{ barangKey: string; qtyStr: string }>;
    catatanJadwal: string;
  };

  const makeEmptyTujuan = (): TujuanRow => ({
    customerId: "",
    kategori: "VISIT",
    penawaranId: "",
    trialItems: [{ barangKey: "", qtyStr: "1" }],
    catatanJadwal: "",
  });

  // State modal Buat Jadwal (mendukung multi-customer dalam 1 kali simpan)
  const [salesId, setSalesId] = useState(salesList[0]?.id ?? "");
  const [tanggalJadwal, setTanggalJadwal] = useState(defaultTanggal);
  const [tujuanList, setTujuanList] = useState<TujuanRow[]>([makeEmptyTujuan()]);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [pendingBuat, startBuat] = useTransition();
  const [pendingBatal, startBatal] = useTransition();

  const antrianNego = useMemo(
    () => kunjunganList.filter((k) => k.status === "MENUNGGU_VERIFIKASI_NEGO"),
    [kunjunganList]
  );

  const antrianBatal = useMemo(
    () => kunjunganList.filter((k) => k.status === "MENUNGGU_VERIFIKASI_BATAL"),
    [kunjunganList]
  );

  // Admin hanya melihat antrean Verifikasi Batal; Super Admin melihat Customer Baru + Nego + Batal
  const totalAntrianVerif = isSuperAdmin
    ? pendingCustomers.length + antrianNego.length + antrianBatal.length
    : antrianBatal.length;

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: c.id,
        label: `[${c.kodeCustomer}] ${c.nama}`,
        sublabel: c.wilayah,
        searchText: `${c.kodeCustomer} ${c.nama} ${c.wilayah} ${c.alamat ?? ""}`,
      })),
    [customers]
  );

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

  const updateTujuan = (idx: number, patch: Partial<TujuanRow>) => {
    setTujuanList((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const addTujuan = () => {
    setTujuanList((prev) => [...prev, makeEmptyTujuan()]);
  };

  const removeTujuan = (idx: number) => {
    setTujuanList((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
    );
  };

  const submitJadwal = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);

    for (let idx = 0; idx < tujuanList.length; idx++) {
      const row = tujuanList[idx]!;
      if (!row.customerId) {
        setFormErr(`Tujuan Customer #${idx + 1}: pilih customer terlebih dahulu.`);
        return;
      }
      if (row.kategori === "TRIAL") {
        const validItems = row.trialItems.filter((t) => t.barangKey.trim() !== "");
        if (validItems.length === 0) {
          setFormErr(
            `Tujuan #${idx + 1} (Trial Produk): pilih minimal 1 barang trial yang dibawa sales.`
          );
          return;
        }
        for (const ti of validItems) {
          const qty = Number(ti.qtyStr.replace(",", "."));
          if (!Number.isFinite(qty) || qty <= 0) {
            setFormErr(
              `Tujuan #${idx + 1} (Trial Produk): quantity barang trial harus lebih dari 0.`
            );
            return;
          }
        }
      }
    }

    startBuat(async () => {
      const res = await buatJadwalSalesBatch({
        salesId,
        tanggalJadwal,
        tujuan: tujuanList.map((row) => ({
          customerId: row.customerId,
          kategori: row.kategori,
          penawaranId: row.kategori === "PENAWARAN" ? row.penawaranId : undefined,
          trialItems:
            row.kategori === "TRIAL"
              ? row.trialItems
                  .filter((t) => t.barangKey.trim() !== "")
                  .map((t) => ({
                    barangKey: t.barangKey,
                    qty: Number(t.qtyStr.replace(",", ".")),
                  }))
              : undefined,
          catatanJadwal: row.catatanJadwal || undefined,
        })),
      });
      if (!res.success) {
        setFormErr(res.error ?? "Gagal membuat jadwal.");
        return;
      }
      setModalJadwal(false);
      setTujuanList([makeEmptyTujuan()]);
      router.refresh();
    });
  };

  const handleBatalkan = (id: string) => {
    if (!confirm("Batalkan jadwal kunjungan ini?")) return;
    startBatal(async () => {
      await batalkanJadwalSales(id);
      router.refresh();
    });
  };

  const qsPdf = new URLSearchParams(
    Object.entries(filter).filter(([, v]) => Boolean(v)) as [string, string][]
  ).toString();

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("monitoring")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition",
              tab === "monitoring"
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            <Calendar size={15} />
            Jadwal &amp; Monitoring
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-semibold",
                tab === "monitoring"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600"
              )}
            >
              {kunjunganList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab("verifikasi")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition",
              tab === "verifikasi"
                ? "bg-slate-900 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            <AlertTriangle size={15} />
            {isSuperAdmin
              ? "Verifikasi (Customer, Nego & Batal)"
              : "Verifikasi Batal"}
            {totalAntrianVerif > 0 && (
              <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                {totalAntrianVerif}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/pdf/laporan-sales${qsPdf ? `?${qsPdf}` : ""}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer size={14} /> Cetak PDF Laporan
          </a>
          <Button onClick={() => setModalJadwal(true)}>
            <Plus size={15} /> Buat Jadwal Kunjungan
          </Button>
        </div>
      </div>

      {tab === "verifikasi" ? (
        <div className="space-y-6">
          {totalAntrianVerif === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-400">
              {isSuperAdmin
                ? "✅ Tidak ada pengajuan customer baru, negosiasi harga, maupun pembatalan kunjungan yang menunggu verifikasi."
                : "✅ Tidak ada pengajuan pembatalan kunjungan yang menunggu verifikasi."}
            </div>
          ) : (
            <>
              {isSuperAdmin && pendingCustomers.length > 0 && (
                <VerifikasiCustomerBaruSection items={pendingCustomers} />
              )}

              {antrianBatal.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Ban size={16} className="text-red-700" />
                    <h2 className="text-sm font-bold uppercase tracking-wide text-red-800">
                      Pengajuan Pembatalan Kunjungan ({antrianBatal.length})
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {antrianBatal.map((it) => (
                      <div
                        key={it.id}
                        className="flex flex-col justify-between gap-4 rounded-2xl border border-red-200 bg-white p-4 shadow-sm transition hover:border-red-300 md:flex-row md:items-center"
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                              Pengajuan Batal
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {it.nomorKunjungan}
                            </span>
                            <span
                              className={cn(
                                "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                badgeKategoriCls(it.kategori)
                              )}
                            >
                              {KATEGORI_LABEL[it.kategori]}
                            </span>
                            {it.nomorPenawaran && (
                              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                {it.nomorPenawaran}
                              </span>
                            )}
                            {it.fotoBuktiBatalUrl && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                <Camera size={10} /> Ada Foto Bukti
                              </span>
                            )}
                          </div>

                          <div className="text-base font-bold text-slate-900">
                            {it.customerNama}
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              ({it.customerWilayah})
                            </span>
                          </div>

                          <div className="line-clamp-2 rounded-lg border border-red-100 bg-red-50/60 px-3 py-1.5 text-xs text-red-950">
                            <strong>Alasan Sales:</strong> {it.alasanBatal || "-"}
                          </div>

                          <div className="text-[11px] text-slate-500">
                            Sales:{" "}
                            <strong className="text-slate-700">{it.salesNama}</strong> ·
                            Jadwal {it.tanggalJadwal}
                            {it.diajukanBatalAtLabel
                              ? ` · Diajukan ${it.diajukanBatalAtLabel}`
                              : ""}
                          </div>
                        </div>

                        <div className="shrink-0">
                          <Link
                            href={`/kunjungan-sales/verifikasi/${it.id}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700 md:w-auto"
                          >
                            Tinjau &amp; Verifikasi <ArrowRight size={14} />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isSuperAdmin && antrianNego.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <BadgePercent size={16} className="text-amber-700" />
                    <h2 className="text-sm font-bold uppercase tracking-wide text-amber-800">
                      Pengajuan Negosiasi Harga ({antrianNego.length})
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {antrianNego.map((it) => {
                      const adaRugi = it.negoItems.some((n) => n.isRugiJikaNego);
                      return (
                        <div
                          key={it.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm transition hover:border-amber-300 md:flex-row md:items-center"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                                Negosiasi Harga
                              </span>
                              <span className="font-mono text-xs font-bold text-slate-900">
                                {it.nomorKunjungan}
                              </span>
                              {it.nomorPenawaran && (
                                <span className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                  <FileText size={10} /> {it.nomorPenawaran}
                                </span>
                              )}
                              {it.pajakPersenPenawaran > 0 && (
                                <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                  Incl. PPN {it.pajakPersenPenawaran}%
                                </span>
                              )}
                              {adaRugi && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                  <AlertTriangle size={10} /> Ada Item Di Bawah Modal
                                </span>
                              )}
                            </div>

                            <div className="text-base font-bold text-slate-900">
                              {it.customerNama}
                              <span className="ml-2 text-xs font-normal text-slate-500">
                                ({it.customerWilayah})
                              </span>
                            </div>

                            {it.negoItems.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {it.negoItems.slice(0, 3).map((n) => (
                                  <span
                                    key={n.id}
                                    className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-[11px] text-amber-950"
                                  >
                                    <span className="font-semibold">{n.namaBarang}</span>:{" "}
                                    <span className="font-mono text-slate-500 line-through">
                                      {formatRupiah(n.hargaAwalPerSatuan)}
                                    </span>{" "}
                                    →{" "}
                                    <span className="font-mono font-bold text-amber-900">
                                      {formatRupiah(n.hargaNegoPerSatuan)}/{n.satuan}
                                    </span>
                                  </span>
                                ))}
                                {it.negoItems.length > 3 && (
                                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                                    +{it.negoItems.length - 3} item lainnya
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="text-[11px] text-slate-500">
                              Sales:{" "}
                              <strong className="text-slate-700">{it.salesNama}</strong> ·
                              Check-in {it.checkinAtLabel ?? "-"}
                              {it.catatanNego ? ` · Catatan: "${it.catatanNego}"` : ""}
                            </div>
                          </div>

                          <div className="shrink-0">
                            <Link
                              href={`/kunjungan-sales/verifikasi/${it.id}`}
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700 md:w-auto"
                            >
                              Tinjau &amp; Verifikasi <ArrowRight size={14} />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Filter Bar */}
          <form
            method="GET"
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div>
              <Label className="text-xs">Dari Tanggal</Label>
              <Input type="date" name="dari" defaultValue={filter.dari ?? ""} />
            </div>
            <div>
              <Label className="text-xs">Sampai Tanggal</Label>
              <Input type="date" name="sampai" defaultValue={filter.sampai ?? ""} />
            </div>
            <div>
              <Label className="text-xs">Sales</Label>
              <Select name="salesId" defaultValue={filter.salesId ?? ""}>
                <option value="">Semua Sales</option>
                {salesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label className="text-xs">Kategori</Label>
              <Select name="kategori" defaultValue={filter.kategori ?? ""}>
                <option value="">Semua Kategori</option>
                <option value="VISIT">Visit</option>
                <option value="TRIAL">Trial Produk</option>
                <option value="PENAWARAN">Penawaran Harga</option>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select name="status" defaultValue={filter.status ?? ""}>
                <option value="">Semua Status</option>
                <option value="TERJADWAL">Terjadwal</option>
                <option value="SELESAI">Selesai</option>
                <option value="MENUNGGU_VERIFIKASI_NEGO">Menunggu Verifikasi Nego</option>
                <option value="MENUNGGU_VERIFIKASI_BATAL">Menunggu Verifikasi Batal</option>
                <option value="MENUNGGU_VERIFIKASI_CUSTOMER">Menunggu Verifikasi Customer Baru</option>
                <option value="NEGO_DISETUJUI">Nego Disetujui</option>
                <option value="NEGO_DITOLAK">Nego Ditolak</option>
                <option value="DIBATALKAN">Dibatalkan</option>
              </Select>
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">
                Terapkan Filter
              </Button>
            </div>
          </form>

          {/* Tabel Monitoring */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nomor &amp; Jadwal</th>
                  <th className="px-4 py-3">Sales &amp; Customer</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Absen GPS &amp; Foto</th>
                  <th className="px-4 py-3">Ringkasan Hasil</th>
                  <th className="px-4 py-3 text-center">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kunjunganList.map((k) => (
                  <tr key={k.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        {k.nomorKunjungan}
                      </div>
                      <div className="text-xs text-slate-500">{k.tanggalJadwal}</div>
                      <span
                        className={cn(
                          "mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold",
                          k.sumber === "DADAKAN"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        )}
                      >
                        {k.sumber === "DADAKAN" ? "Dadakan" : "Jadwal Kantor"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {k.customerNama}
                      </div>
                      <div className="text-xs text-slate-500">
                        {k.customerWilayah} · Sales:{" "}
                        <strong className="text-slate-700">{k.salesNama}</strong>
                      </div>
                      {k.catatanJadwal && (
                        <div className="mt-1 text-[11px] text-slate-400">
                          Catatan jadwal: {k.catatanJadwal}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                          badgeKategoriCls(k.kategori)
                        )}
                      >
                        {KATEGORI_LABEL[k.kategori]}
                      </span>
                      {k.nomorPenawaran && (
                        <div className="mt-1 font-mono text-[11px] font-semibold text-slate-700">
                          {k.nomorPenawaran}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {k.checkinAtLabel ? (
                        <div className="space-y-1">
                          <div className="font-mono text-[11px] font-semibold text-slate-800">
                            {k.checkinAtLabel}
                          </div>
                          {k.latitude !== null && k.longitude !== null && (
                            <a
                              href={`https://www.google.com/maps?q=${k.latitude},${k.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                            >
                              <MapPin size={12} />
                              Buka Maps
                              {k.akurasiMeter ? ` (±${Math.round(k.akurasiMeter)}m)` : ""}
                            </a>
                          )}
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {k.fotoLokasiUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFotoModal({
                                    url: k.fotoLokasiUrl!,
                                    title: `Foto Lokasi — ${k.customerNama}`,
                                  })
                                }
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Foto Lokasi
                              </button>
                            )}
                            {k.fotoHasilTrialUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFotoModal({
                                    url: k.fotoHasilTrialUrl!,
                                    title: `Foto Hasil Trial — ${k.customerNama}`,
                                  })
                                }
                                className="rounded border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-700 hover:bg-purple-100"
                              >
                                Foto Trial
                              </button>
                            )}
                            {k.fotoPenawaranUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFotoModal({
                                    url: k.fotoPenawaranUrl!,
                                    title: `Foto Bukti Penawaran — ${k.customerNama}`,
                                  })
                                }
                                className="rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-700 hover:bg-orange-100"
                              >
                                Foto SPH
                              </button>
                            )}
                          </div>
                        </div>
                      ) : k.fotoBuktiBatalUrl ? (
                        <div className="space-y-1">
                          {k.diajukanBatalAtLabel && (
                            <div className="font-mono text-[11px] font-semibold text-red-700">
                              Ajuan batal: {k.diajukanBatalAtLabel}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setFotoModal({
                                url: k.fotoBuktiBatalUrl!,
                                title: `Foto Bukti Batal — ${k.customerNama}`,
                              })
                            }
                            className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 hover:bg-red-100"
                          >
                            Foto Bukti Batal
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">Belum check-in</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {k.alasanBatal && (
                        <div className="mb-1 rounded bg-red-50 px-2 py-1 text-[11px] text-red-900">
                          <strong>Alasan Batal:</strong> {k.alasanBatal}
                        </div>
                      )}
                      {k.trialItems.length > 0 && (
                        <ul className="mb-1 space-y-0.5">
                          {k.trialItems.map((t) => (
                            <li key={t.id} className="font-medium text-purple-900">
                              • {t.namaBarang} — {t.qty} {t.satuan}
                            </li>
                          ))}
                        </ul>
                      )}
                      {k.negoItems.length > 0 && (
                        <ul className="mb-1 space-y-1">
                          {k.negoItems.map((n) => (
                            <li key={n.id} className="font-medium text-orange-900">
                              <div>
                                • {n.namaBarang}: Nego{" "}
                                <span className="font-mono font-bold">
                                  {formatRupiah(n.hargaNegoPerSatuan)}/{n.satuan}
                                </span>
                                {n.hargaDisetujuiSatuan !== null && (
                                  <span className="ml-1 text-emerald-700">
                                    (ACC {formatRupiah(n.hargaDisetujuiSatuan)})
                                  </span>
                                )}
                              </div>
                              {n.hargaDisetujuiSatuan !== null &&
                                n.hargaJualNonCrnAcc !== null && (
                                  <div className="pl-3 font-mono text-[10px] text-slate-600">
                                    Input Admin: Harga Jual{" "}
                                    <b className="text-slate-900">
                                      {formatRupiah(n.hargaJualNonCrnAcc)}
                                    </b>{" "}
                                    · CRN{" "}
                                    <b className="text-purple-800">
                                      {formatRupiah(
                                        n.crnDisetujuiPerUnit ?? n.crnPerUnit
                                      )}
                                    </b>
                                  </div>
                                )}
                            </li>
                          ))}
                        </ul>
                      )}
                      {k.keteranganHasil && (
                        <div className="text-slate-600">{k.keteranganHasil}</div>
                      )}
                      {k.catatanVerifikasi && (
                        <div className="mt-1 rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-700">
                          <strong>Keputusan {k.verifikatorNama}:</strong>{" "}
                          {k.catatanVerifikasi}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            badgeStatusCls(k.status)
                          )}
                        >
                          {STATUS_KUNJUNGAN_LABEL[k.status] ?? k.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDetailItem(k)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                        >
                          <Eye size={12} /> Detail
                        </button>
                        {(((k.status === "MENUNGGU_VERIFIKASI_NEGO" ||
                          k.status === "MENUNGGU_VERIFIKASI_CUSTOMER") &&
                          isSuperAdmin) ||
                          k.status === "MENUNGGU_VERIFIKASI_BATAL") && (
                          <Link
                            href={
                              k.status === "MENUNGGU_VERIFIKASI_CUSTOMER"
                                ? `/kunjungan-sales/verifikasi/customer/${k.customerId}`
                                : `/kunjungan-sales/verifikasi/${k.id}`
                            }
                            className="text-[11px] font-semibold text-orange-700 hover:underline"
                          >
                            Verifikasi Sekarang →
                          </Link>
                        )}
                        {k.status === "TERJADWAL" && (
                          <button
                            type="button"
                            disabled={pendingBatal}
                            onClick={() => handleBatalkan(k.id)}
                            className="text-[11px] font-medium text-red-600 hover:underline"
                          >
                            Batalkan
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {kunjunganList.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-12 text-center text-sm text-slate-400"
                    >
                      Belum ada jadwal atau riwayat kunjungan sales pada filter ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Buat Jadwal Kunjungan Sales */}
      <Dialog
        open={modalJadwal}
        onClose={() => setModalJadwal(false)}
        title="Buat Jadwal Kunjungan Sales"
      >
        <form onSubmit={submitJadwal} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Sales *</Label>
              <Select
                value={salesId}
                onChange={(e) => setSalesId(e.target.value)}
                required
              >
                <option value="">-- Pilih Sales --</option>
                {salesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} (@{s.username})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Tanggal Jadwal *</Label>
              <Input
                type="date"
                value={tanggalJadwal}
                onChange={(e) => setTanggalJadwal(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="mb-0">
                Daftar Customer Tujuan ({tujuanList.length}) *
              </Label>
              <button
                type="button"
                onClick={addTujuan}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={13} /> Tambah Customer Lain
              </button>
            </div>

            <div className="max-h-[52vh] space-y-3 overflow-y-auto pb-28 pr-1">
              {tujuanList.map((row, idx) => {
                const selectedCust =
                  customers.find((c) => c.id === row.customerId) ?? null;
                const sphForRow = selectedCust
                  ? penawaranList.filter(
                      (p) =>
                        p.namaCustomer.trim().toLowerCase() ===
                        selectedCust.nama.trim().toLowerCase()
                    )
                  : [];

                return (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        Tujuan Customer #{idx + 1}
                      </span>
                      {tujuanList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTujuan(idx)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={13} /> Hapus
                        </button>
                      )}
                    </div>

                    <div>
                      <Label className="text-xs">Customer (Master Customer) *</Label>
                      <SearchableSelect
                        options={customerOptions}
                        value={row.customerId}
                        onChange={(val) =>
                          updateTujuan(idx, {
                            customerId: val,
                            penawaranId: "",
                          })
                        }
                        placeholder="Ketik nama, kode, atau wilayah customer..."
                        emptyText="Customer tidak ditemukan."
                      />
                    </div>

                    <div>
                      <Label className="text-xs">Kategori Kunjungan *</Label>
                      <div className="mt-1 grid grid-cols-3 gap-2">
                        {(["VISIT", "TRIAL", "PENAWARAN"] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => updateTujuan(idx, { kategori: k })}
                            className={cn(
                              "rounded-xl border px-3 py-2 text-xs font-semibold transition",
                              row.kategori === k
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            )}
                          >
                            {KATEGORI_LABEL[k]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {row.kategori === "TRIAL" && (
                      <div className="space-y-2.5 rounded-xl border border-purple-200 bg-purple-50/70 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="mb-0 text-xs text-purple-950">
                            Barang Trial yang Dibawa Sales &amp; Qty *
                          </Label>
                          <button
                            type="button"
                            onClick={() =>
                              updateTujuan(idx, {
                                trialItems: [
                                  ...row.trialItems,
                                  { barangKey: "", qtyStr: "1" },
                                ],
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-purple-800"
                          >
                            <Plus size={12} /> Tambah Barang
                          </button>
                        </div>

                        {row.trialItems.map((ti, tIdx) => {
                          const selectedB = barangTrialList.find(
                            (b) => b.key === ti.barangKey
                          );
                          return (
                            <div
                              key={tIdx}
                              className="flex flex-wrap items-center gap-2 rounded-lg border border-purple-200 bg-white p-2"
                            >
                              <SearchableSelect
                                options={barangTrialOptions}
                                value={ti.barangKey}
                                onChange={(val) =>
                                  updateTujuan(idx, {
                                    trialItems: row.trialItems.map((x, xi) =>
                                      xi === tIdx ? { ...x, barangKey: val } : x
                                    ),
                                  })
                                }
                                placeholder="Ketik kode atau nama barang trial..."
                                emptyText="Barang trial tidak ditemukan."
                                className="min-w-[200px] flex-1"
                                inputClassName="h-9"
                              />
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={ti.qtyStr}
                                  placeholder="Qty"
                                  onChange={(e) => {
                                    const cleaned = e.target.value
                                      .replace(",", ".")
                                      .replace(/[^0-9.]/g, "")
                                      .replace(/(\..*)\./g, "$1");
                                    updateTujuan(idx, {
                                      trialItems: row.trialItems.map((x, xi) =>
                                        xi === tIdx
                                          ? { ...x, qtyStr: cleaned }
                                          : x
                                      ),
                                    });
                                  }}
                                  required
                                  className="h-9 w-20 rounded-lg border border-slate-300 px-2.5 text-right font-mono text-xs font-bold text-slate-900 focus:border-purple-600 focus:outline-none"
                                />
                                <span className="rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-700">
                                  {selectedB?.satuan ?? "Satuan"}
                                </span>
                                {row.trialItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateTujuan(idx, {
                                        trialItems: row.trialItems.filter(
                                          (_, xi) => xi !== tIdx
                                        ),
                                      })
                                    }
                                    className="rounded p-1 text-red-600 hover:bg-red-50"
                                    title="Hapus barang"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {row.kategori === "PENAWARAN" && (
                      <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
                        <Label className="text-xs text-orange-950">
                          Pilih Surat Penawaran (SPH) — Otomatis per Customer *
                        </Label>
                        {!row.customerId ? (
                          <p className="mt-1 text-xs text-orange-800">
                            Pilih Customer terlebih dahulu untuk menampilkan daftar SPH-nya.
                          </p>
                        ) : sphForRow.length === 0 ? (
                          <div className="mt-1 space-y-2 text-xs text-red-700">
                            <p>
                              Belum ada Surat Penawaran (DRAFT) untuk{" "}
                              <strong>{selectedCust?.nama}</strong>.
                            </p>
                            <Link
                              href={`/penawaran/buat-baru?customer=${encodeURIComponent(
                                selectedCust?.nama ?? ""
                              )}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              + Buat SPH untuk Customer Ini
                            </Link>
                          </div>
                        ) : (
                          <Select
                            value={row.penawaranId}
                            onChange={(e) =>
                              updateTujuan(idx, { penawaranId: e.target.value })
                            }
                            required
                            className="mt-1.5 bg-white"
                          >
                            <option value="">-- Pilih Nomor SPH --</option>
                            {sphForRow.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nomorSurat} · {p.tanggal} ({p.jumlahItem} item ·{" "}
                                {formatRupiah(p.grandTotal)})
                              </option>
                            ))}
                          </Select>
                        )}
                      </div>
                    )}

                    <div>
                      <Label className="text-xs">Catatan Jadwal (opsional)</Label>
                      <Textarea
                        rows={1}
                        value={row.catatanJadwal}
                        onChange={(e) =>
                          updateTujuan(idx, { catatanJadwal: e.target.value })
                        }
                        placeholder="Arahan untuk sales (misal bertemu Pak Budi jam 10.00)..."
                        className="bg-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {formErr && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {formErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalJadwal(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={pendingBuat}>
              {pendingBuat
                ? "Menyimpan..."
                : tujuanList.length > 1
                  ? `Simpan ${tujuanList.length} Jadwal Customer`
                  : "Simpan Jadwal"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Modal Detail Kunjungan Sales */}
      <KunjunganDetailModal
        item={detailItem}
        isSuperAdmin={isSuperAdmin}
        onClose={() => setDetailItem(null)}
        onPreviewFoto={(url, title) => setFotoModal({ url, title })}
      />

      {/* Lightbox Preview Foto */}
      {fotoModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setFotoModal(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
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
              className="max-h-[78vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
