"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
  Filter,
  History,
  Building2,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { BahanMurniSchema, type BahanMurniInput } from "../schema";
import { saveBahanMurni, deleteBahanMurni } from "../actions";
import type { BahanMurniMasterDTO, SupplierOptionDTO } from "../queries";

type StatusFilter = "AKTIF" | "NONAKTIF" | "SEMUA";

export function BahanMurniManager({
  initialRows,
  suppliers = [],
}: {
  initialRows: BahanMurniMasterDTO[];
  suppliers?: SupplierOptionDTO[];
}) {
  const router = useRouter();
  const [cari, setCari] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("AKTIF");
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [sedangEdit, setSedangEdit] = useState<BahanMurniMasterDTO | null>(
    null
  );
  const [riwayatModalRow, setRiwayatModalRow] =
    useState<BahanMurniMasterDTO | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pendingDelete, startDeleteTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BahanMurniInput>({
    resolver: zodResolver(BahanMurniSchema),
    defaultValues: {
      id: "",
      kodeBahan: "",
      nama: "",
      satuan: "KG",
      hargaSupplier: 0,
      supplierId: "",
    },
  });

  const selectedSupplierId = watch("supplierId") ?? "";

  const supplierOptions = useMemo(
    () =>
      suppliers.map((s) => ({
        value: s.id,
        label: s.namaPt,
        sublabel: s.pic ? `PIC: ${s.pic}` : undefined,
        searchText: `${s.namaPt} ${s.pic ?? ""}`,
      })),
    [suppliers]
  );

  const counts = useMemo(() => {
    const aktif = initialRows.filter((r) => r.isActive).length;
    const nonaktif = initialRows.filter((r) => !r.isActive).length;
    return { aktif, nonaktif, semua: initialRows.length };
  }, [initialRows]);

  const rowsTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return initialRows.filter((r) => {
      if (statusFilter === "AKTIF" && !r.isActive) return false;
      if (statusFilter === "NONAKTIF" && r.isActive) return false;
      if (!q) return true;
      return (
        r.kodeBahan.toLowerCase().includes(q) ||
        r.kodeBahanBersih.toLowerCase().includes(q) ||
        r.nama.toLowerCase().includes(q) ||
        r.satuan.toLowerCase().includes(q) ||
        (r.namaSupplier ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialRows, cari, statusFilter]);

  const bukaModalTambah = () => {
    setSedangEdit(null);
    setServerError(null);
    reset({
      id: "",
      kodeBahan: "",
      nama: "",
      satuan: "KG",
      hargaSupplier: 0,
      supplierId: "",
    });
    setModalTerbuka(true);
  };

  const bukaModalEdit = (row: BahanMurniMasterDTO) => {
    setSedangEdit(row);
    setServerError(null);
    reset({
      id: row.id,
      kodeBahan: row.kodeBahanBersih,
      nama: row.nama,
      satuan: row.satuan,
      hargaSupplier: row.hargaSupplier,
      supplierId: row.supplierId ?? "",
    });
    setModalTerbuka(true);
  };

  const tutupModal = () => {
    setModalTerbuka(false);
    setSedangEdit(null);
    setServerError(null);
  };

  const onSubmit = async (data: BahanMurniInput) => {
    setServerError(null);
    setPesanSukses(null);

    const res = await saveBahanMurni(data);
    if (!res.success) {
      setServerError(res.error);
      return;
    }

    setPesanSukses(
      sedangEdit
        ? `Bahan murni ${data.kodeBahan} berhasil diperbarui (riwayat harga tercatat otomatis bila ada perubahan).`
        : `Bahan murni ${data.kodeBahan} berhasil ditambahkan.`
    );
    tutupModal();
    router.refresh();
  };

  const handleHapus = (row: BahanMurniMasterDTO) => {
    if (
      !window.confirm(
        `Nonaktifkan (Soft Delete) bahan murni "${row.nama}" (${row.kodeBahanBersih})?\n\nKode "${row.kodeBahanBersih}" akan dibebaskan agar bisa digunakan kembali jika diperlukan.`
      )
    ) {
      return;
    }

    setServerError(null);
    setPesanSukses(null);
    startDeleteTransition(async () => {
      const res = await deleteBahanMurni(row.id);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      setPesanSukses(
        `Bahan murni ${row.kodeBahanBersih} berhasil dinonaktifkan (diarsipkan).`
      );
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Error / Sukses */}
      {serverError && !modalTerbuka && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
          <div>{serverError}</div>
        </div>
      )}

      {pesanSukses && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <div>{pesanSukses}</div>
        </div>
      )}

      {/* Toolbar Pencarian, Filter Status (Aktif / Nonaktif) & Tombol Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative w-full sm:w-72">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari kode, nama bahan, PT supplier..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {/* Toggle & Dropdown Filter Status: Aktif / Nonaktif */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
              <Filter size={13} />
              Status:
            </span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="AKTIF">Aktif ({counts.aktif})</option>
              <option value="NONAKTIF">Nonaktif ({counts.nonaktif})</option>
              <option value="SEMUA">Semua Status ({counts.semua})</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/master/supplier"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Building2 size={15} />
            Kelola Master Supplier
          </Link>
          <button
            type="button"
            onClick={bukaModalTambah}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus size={16} />
            Tambah Bahan Murni
          </button>
        </div>
      </div>

      {/* Tabel Data Bahan Murni */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {rowsTersaring.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Package size={38} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Belum ada data bahan murni yang cocok dengan filter
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Tambahkan bahan murni supplier atau ubah filter Status (Aktif / Nonaktif).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Kode Bahan</th>
                  <th className="px-4 py-3">Nama Bahan Murni</th>
                  <th className="px-4 py-3">Supplier (PT)</th>
                  <th className="px-4 py-3 text-center">Satuan</th>
                  <th className="px-4 py-3 text-right">
                    Harga Supplier / HPP Dasar
                  </th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Pemakaian</th>
                  <th className="px-4 py-3 text-center">Diperbarui</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rowsTersaring.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      "hover:bg-slate-50/70",
                      !row.isActive && "bg-slate-50/50 opacity-75"
                    )}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      <div>{row.kodeBahanBersih}</div>
                      {!row.isActive && row.kodeBahan !== row.kodeBahanBersih && (
                        <div className="text-[10px] font-normal text-slate-400">
                          {row.kodeBahan}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.nama}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.namaSupplier ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-800">
                          <Building2 size={13} className="text-blue-600" />
                          {row.namaSupplier}
                        </span>
                      ) : (
                        <span className="text-slate-400">Belum ditentukan</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {row.satuan}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-900">
                      {formatRupiah(row.hargaSupplier)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge level={row.isActive ? "HIJAU" : "ABU"}>
                        {row.isActive ? "AKTIF" : "NONAKTIF"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-500">
                      {row.dipakaiResepCount} resep ·{" "}
                      {row.dipakaiPenawaranCount} penawaran
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-500">
                      {row.updatedAtLabel}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRiwayatModalRow(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                          title="Lihat Detail Riwayat Perubahan Harga & Supplier"
                        >
                          <History size={13} />
                          Detail Riwayat ({row.riwayatHargaCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => bukaModalEdit(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil size={13} />
                          {row.isActive ? "Edit" : "Aktifkan / Edit"}
                        </button>
                        {row.isActive && (
                          <button
                            type="button"
                            disabled={pendingDelete}
                            title="Soft Delete (Nonaktifkan bahan murni & bebaskan kode unik)"
                            onClick={() => handleHapus(row)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 size={13} />
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Detail Riwayat Harga (Price Ledger) */}
      {riwayatModalRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Detail Riwayat Harga — {riwayatModalRow.nama} (
                  {riwayatModalRow.kodeBahanBersih})
                </h2>
                <p className="text-xs text-slate-500">
                  Rekam jejak otomatis (Price Ledger) setiap terjadi perubahan harga modal maupun perpindahan PT Supplier.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRiwayatModalRow(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Ringkasan Kondisi Aktif Saat Ini */}
            <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-semibold uppercase text-emerald-700">
                  Harga Aktif Saat Ini
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                  {formatRupiah(riwayatModalRow.hargaSupplier)}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    / {riwayatModalRow.satuan}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase text-emerald-700">
                  Supplier Saat Ini
                </div>
                <div className="mt-0.5 text-xs font-semibold text-slate-900">
                  {riwayatModalRow.namaSupplier || "Belum ditentukan"}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase text-emerald-700">
                  Terakhir Diperbarui
                </div>
                <div className="mt-0.5 text-xs text-slate-700">
                  {riwayatModalRow.updatedAtLabel}
                </div>
              </div>
            </div>

            {riwayatModalRow.riwayatHarga.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center">
                <History size={32} className="mx-auto text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">
                  Belum ada riwayat perubahan harga atau supplier
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Saat bahan murni ini diedit dengan harga atau PT Supplier yang berbeda, data sebelumnya akan tercatat otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">No</th>
                      <th className="px-4 py-2.5">Tanggal Perubahan</th>
                      <th className="px-4 py-2.5">Supplier Pada Saat Itu</th>
                      <th className="px-4 py-2.5 text-right">Harga Lama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {riwayatModalRow.riwayatHarga.map((hist, idx) => (
                      <tr key={hist.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">
                          <div className="font-medium text-slate-900">
                            {hist.tanggalPerubahanLabel}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {hist.tanggalPerubahanWaktu} WIB
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {hist.namaSupplierLama ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                              <Building2 size={13} className="text-slate-400" />
                              {hist.namaSupplierLama}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              Tanpa Supplier / Belum Ditentukan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-slate-900">
                          {formatRupiah(hist.hargaLama)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setRiwayatModalRow(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Form Tambah / Edit Bahan Murni */}
      {modalTerbuka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {sedangEdit
                    ? `Edit Bahan Murni (${sedangEdit.kodeBahanBersih})`
                    : "Tambah Bahan Murni Baru"}
                </h2>
                <p className="text-xs text-slate-500">
                  {sedangEdit
                    ? "Jika Harga atau Supplier diubah, nilai lama akan otomatis diarsipkan ke Riwayat Harga."
                    : "Perubahan harga supplier akan langsung memperbarui kalkulasi HPP untuk penawaran berikutnya."}
                </p>
              </div>
              <button
                type="button"
                onClick={tutupModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {serverError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-red-600" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <input type="hidden" {...register("id")} />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Kode Bahan <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: BM-005"
                    {...register("kodeBahan")}
                    className={cn(
                      "w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm uppercase focus:outline-none",
                      errors.kodeBahan
                        ? "border-red-300 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-900"
                    )}
                  />
                  {errors.kodeBahan && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.kodeBahan.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Satuan Takar / Beli <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: KG, Liter, Drum"
                    {...register("satuan")}
                    className={cn(
                      "w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none",
                      errors.satuan
                        ? "border-red-300 focus:border-red-500"
                        : "border-slate-300 focus:border-slate-900"
                    )}
                  />
                  {errors.satuan && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.satuan.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Bahan Murni <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Citric Acid Anhydrous 99%"
                  {...register("nama")}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none",
                    errors.nama
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.nama && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.nama.message}
                  </p>
                )}
              </div>

              {/* Searchable Combobox Supplier (ketik untuk mencari Master Supplier) */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Supplier (PT Pemasok)
                  </label>
                  <Link
                    href="/master/supplier"
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    + Tambah PT Supplier Baru
                  </Link>
                </div>
                <input type="hidden" {...register("supplierId")} />
                <SearchableSelect
                  options={supplierOptions}
                  value={selectedSupplierId}
                  onChange={(val) =>
                    setValue("supplierId", val, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                  placeholder="Ketik nama PT Supplier atau PIC untuk mencari..."
                  emptyText="Supplier tidak ditemukan di Master Supplier."
                  inputClassName="h-[42px] text-sm font-normal"
                />
                {errors.supplierId && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.supplierId.message}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Harga Supplier per Satuan (Rp){" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min={1}
                  placeholder="Contoh: 18500"
                  {...register("hargaSupplier", { valueAsNumber: true })}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm font-semibold focus:outline-none",
                    errors.hargaSupplier
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.hargaSupplier && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.hargaSupplier.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={tutupModal}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Save size={15} />
                  {isSubmitting ? "Menyimpan..." : "Simpan Bahan Murni"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
