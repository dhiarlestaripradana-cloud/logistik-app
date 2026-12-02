"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FlaskConical,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
  Calculator,
  Filter,
} from "lucide-react";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import {
  ProdukMixingSchema,
  hitungHppProdukMixing,
  type ProdukMixingInput,
} from "../schema";
import { saveProdukMixing, deleteProdukMixing } from "../actions";
import type {
  BahanMurniMasterDTO,
  ProdukMixingMasterDTO,
} from "../queries";

// ---------------------------------------------------------------------
//  Sub-komponen Combobox Pencarian Bahan Murni untuk Resep Mixing
// ---------------------------------------------------------------------
function BahanMurniCombobox({
  value,
  onChange,
  bahanList,
  error,
}: {
  value: string;
  onChange: (bahanId: string) => void;
  bahanList: BahanMurniMasterDTO[];
  error?: string;
}) {
  const [cari, setCari] = useState("");
  const [terbuka, setTerbuka] = useState(false);

  const opsi = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return bahanList.filter(
      (b) =>
        (b.isActive || b.id === value) &&
        (!q ||
          b.kodeBahanBersih.toLowerCase().includes(q) ||
          b.nama.toLowerCase().includes(q))
    );
  }, [bahanList, cari, value]);

  const terpilih = useMemo(
    () => bahanList.find((b) => b.id === value) ?? null,
    [bahanList, value]
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border bg-white px-3 py-2 text-left text-xs transition focus:outline-none",
          error
            ? "border-red-300"
            : "border-slate-300 hover:border-slate-400 focus:border-slate-900"
        )}
      >
        {terpilih ? (
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                {terpilih.kodeBahanBersih}
              </span>
              <span className="truncate font-semibold text-slate-900">
                {terpilih.nama}
              </span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {formatRupiah(terpilih.hargaSupplier)} / {terpilih.satuan}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">Pilih atau cari Bahan Murni...</span>
        )}
        <Search size={14} className="ml-2 shrink-0 text-slate-400" />
      </button>

      {terbuka && (
        <div className="absolute left-0 right-0 z-40 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="relative mb-2">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Ketik kode atau nama bahan murni..."
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs focus:border-slate-900 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
            {opsi.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400">
                Bahan murni tidak ditemukan.
              </div>
            ) : (
              opsi.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onChange(b.id);
                    setTerbuka(false);
                    setCari("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50",
                    value === b.id && "bg-blue-50/70"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {b.kodeBahanBersih}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {b.nama}
                    </span>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] font-semibold text-slate-700">
                    {formatRupiah(b.hargaSupplier)}/{b.satuan}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="mt-1.5 flex justify-end border-t border-slate-100 pt-1">
            <button
              type="button"
              onClick={() => setTerbuka(false)}
              className="rounded px-2 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

type StatusFilter = "AKTIF" | "NONAKTIF" | "SEMUA";

// ---------------------------------------------------------------------
//  KOMPONEN UTAMA: DAPUR MIXING / RESEP MANAGER
// ---------------------------------------------------------------------
export function ProdukMixingManager({
  initialProdukList,
  bahanList,
}: {
  initialProdukList: ProdukMixingMasterDTO[];
  bahanList: BahanMurniMasterDTO[];
}) {
  const router = useRouter();
  const [cari, setCari] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("AKTIF");
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [sedangEdit, setSedangEdit] = useState<ProdukMixingMasterDTO | null>(
    null
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pendingDelete, startDeleteTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProdukMixingInput>({
    resolver: zodResolver(ProdukMixingSchema),
    defaultValues: {
      id: "",
      kodeProduk: "",
      namaProduk: "",
      targetVolume: 100,
      satuanTarget: "Liter",
      komponen: [{ bahanId: "", takaran: 1 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "komponen",
  });

  const watchedTargetVolume = useWatch({ control, name: "targetVolume" }) ?? 1;
  const watchedSatuanTarget =
    useWatch({ control, name: "satuanTarget" }) || "Satuan";
  const watchedKomponen = useWatch({ control, name: "komponen" }) ?? [];

  const bahanMap = useMemo(
    () => new Map(bahanList.map((b) => [b.id, b])),
    [bahanList]
  );

  // Kalkulasi Live Summary Estimasi Modal Batch & HPP per Satuan Target
  const liveHpp = useMemo(() => {
    const baris = watchedKomponen.map((k) => {
      const b = k?.bahanId ? bahanMap.get(k.bahanId) : undefined;
      const hargaSupplier = b ? b.hargaSupplier : 0;
      const satuanBahan = b ? b.satuan : "Satuan";
      const takaran = Math.max(0, Number(k?.takaran) || 0);
      const subtotalBiaya = toMoney(takaran * hargaSupplier);

      return {
        hargaSupplier,
        satuanBahan,
        takaran,
        subtotalBiaya,
      };
    });

    const totalBiayaBatch = toMoney(
      baris.reduce((sum, r) => sum + r.subtotalBiaya, 0)
    );
    const volumeAman =
      Number(watchedTargetVolume) >= 0.1 ? Number(watchedTargetVolume) : 0;
    const hppPerSatuan =
      volumeAman >= 0.1
        ? hitungHppProdukMixing(
            volumeAman,
            baris.map((r) => ({
              takaran: r.takaran,
              hargaSupplier: r.hargaSupplier,
            }))
          )
        : 0;

    return {
      baris,
      totalBiayaBatch,
      volumeAman,
      hppPerSatuan,
    };
  }, [watchedKomponen, watchedTargetVolume, bahanMap]);

  const counts = useMemo(() => {
    const aktif = initialProdukList.filter((p) => p.isActive).length;
    const nonaktif = initialProdukList.filter((p) => !p.isActive).length;
    return { aktif, nonaktif, semua: initialProdukList.length };
  }, [initialProdukList]);

  const produkTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return initialProdukList.filter((p) => {
      if (statusFilter === "AKTIF" && !p.isActive) return false;
      if (statusFilter === "NONAKTIF" && p.isActive) return false;
      if (!q) return true;
      return (
        p.kodeProdukBersih.toLowerCase().includes(q) ||
        p.namaProduk.toLowerCase().includes(q)
      );
    });
  }, [initialProdukList, cari, statusFilter]);

  const bukaFormTambah = () => {
    setSedangEdit(null);
    setServerError(null);
    reset({
      id: "",
      kodeProduk: "",
      namaProduk: "",
      targetVolume: 100,
      satuanTarget: "Liter",
      komponen: [{ bahanId: "", takaran: 1 }],
    });
    setFormTerbuka(true);
  };

  const bukaFormEdit = (produk: ProdukMixingMasterDTO) => {
    setSedangEdit(produk);
    setServerError(null);
    reset({
      id: produk.id,
      kodeProduk: produk.kodeProdukBersih,
      namaProduk: produk.namaProduk,
      targetVolume: produk.targetVolume,
      satuanTarget: produk.satuanTarget,
      komponen:
        produk.komponen.length > 0
          ? produk.komponen.map((k) => ({
              bahanId: k.bahanId,
              takaran: k.takaran,
            }))
          : [{ bahanId: "", takaran: 1 }],
    });
    setFormTerbuka(true);
  };

  const tutupForm = () => {
    setFormTerbuka(false);
    setSedangEdit(null);
    setServerError(null);
  };

  const onSubmit = async (data: ProdukMixingInput) => {
    setServerError(null);
    setPesanSukses(null);

    const res = await saveProdukMixing(data);
    if (!res.success) {
      setServerError(res.error);
      return;
    }

    setPesanSukses(
      sedangEdit
        ? `Resep produk racikan ${data.kodeProduk} berhasil diperbarui.`
        : `Resep produk racikan ${data.kodeProduk} berhasil ditambahkan.`
    );
    tutupForm();
    router.refresh();
  };

  const handleHapus = (produk: ProdukMixingMasterDTO) => {
    if (
      !window.confirm(
        `Nonaktifkan (Soft Delete) resep produk "${produk.namaProduk}" (${produk.kodeProdukBersih})?\n\nKode "${produk.kodeProdukBersih}" akan dibebaskan agar bisa digunakan kembali.`
      )
    ) {
      return;
    }

    setServerError(null);
    setPesanSukses(null);
    startDeleteTransition(async () => {
      const res = await deleteProdukMixing(produk.id);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      setPesanSukses(
        `Produk racikan ${produk.kodeProdukBersih} berhasil dinonaktifkan (diarsipkan).`
      );
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Error / Sukses */}
      {serverError && !formTerbuka && (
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

      {/* Toolbar Pencarian, Filter Status & Tombol Racik Baru */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full md:w-80">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari kode atau nama produk racikan..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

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

        <button
          type="button"
          onClick={bukaFormTambah}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus size={16} />
          Buat Resep Mixing Baru
        </button>
      </div>

      {/* Form Panel Dapur Mixing (Nested useFieldArray + Live HPP Summary) */}
      {formTerbuka && (
        <div className="rounded-2xl border-2 border-slate-900 bg-white p-6 shadow-lg">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {sedangEdit
                  ? `Edit Resep Produk Racikan (${sedangEdit.kodeProdukBersih})`
                  : "Formulir Resep Dapur Mixing Baru"}
              </h2>
              <p className="text-xs text-slate-500">
                Tentukan target volume hasil racikan (wajib &ge; 0.1) dan daftar takaran bahan murni.
              </p>
            </div>
            <button
              type="button"
              onClick={tutupForm}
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

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <input type="hidden" {...register("id")} />

            {/* Header Produk Mixing */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Kode Produk <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: MIX-003"
                  {...register("kodeProduk")}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm uppercase focus:outline-none",
                    errors.kodeProduk
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.kodeProduk && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.kodeProduk.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-5">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Produk Racikan <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Alkaline Degreaser Concentrate"
                  {...register("namaProduk")}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none",
                    errors.namaProduk
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.namaProduk && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.namaProduk.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Volume <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min={0.1}
                  placeholder="100"
                  {...register("targetVolume", { valueAsNumber: true })}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 font-mono text-sm font-semibold focus:outline-none",
                    errors.targetVolume
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.targetVolume && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.targetVolume.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Satuan Target <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Liter / KG"
                  {...register("satuanTarget")}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none",
                    errors.satuanTarget
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.satuanTarget && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.satuanTarget.message}
                  </p>
                )}
              </div>
            </div>

            {/* Daftar Komponen Resep (useFieldArray) */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Komposisi Bahan Murni (Bill of Materials)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih bahan murni dari katalog supplier dan masukkan jumlah takaran untuk 1 batch ({Number(watchedTargetVolume) || 0} {watchedSatuanTarget}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => append({ bahanId: "", takaran: 1 })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus size={14} />
                  Tambah Komponen Bahan
                </button>
              </div>

              <div className="space-y-2.5">
                {fields.map((field, index) => {
                  const rowError = errors.komponen?.[index];
                  const rincian = liveHpp.baris[index] ?? {
                    hargaSupplier: 0,
                    satuanBahan: "Satuan",
                    takaran: 0,
                    subtotalBiaya: 0,
                  };
                  const currentBahanId =
                    watchedKomponen[index]?.bahanId ?? "";

                  return (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-12"
                    >
                      {/* Pilihan Bahan Murni */}
                      <div className="min-w-0 md:col-span-6">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Bahan Murni #{index + 1}{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <BahanMurniCombobox
                          value={currentBahanId}
                          onChange={(bahanId) =>
                            setValue(`komponen.${index}.bahanId`, bahanId, {
                              shouldValidate: true,
                            })
                          }
                          bahanList={bahanList}
                          error={rowError?.bahanId?.message}
                        />
                      </div>

                      {/* Input Takaran */}
                      <div className="md:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Takaran Pemakaian{" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            min={0.001}
                            {...register(`komponen.${index}.takaran`, {
                              valueAsNumber: true,
                            })}
                            className="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-14 font-mono text-xs font-semibold focus:border-slate-900 focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {rincian.satuanBahan}
                          </span>
                        </div>
                        {rowError?.takaran && (
                          <p className="mt-1 text-[11px] text-red-600">
                            {rowError.takaran.message}
                          </p>
                        )}
                      </div>

                      {/* Subtotal Biaya Komponen & Tombol Hapus */}
                      <div className="flex items-center justify-between gap-2 pt-1 md:col-span-3 md:pt-5">
                        <div className="text-xs">
                          <span className="text-slate-400">Biaya: </span>
                          <span className="font-mono font-bold text-slate-800">
                            {formatRupiah(rincian.subtotalBiaya)}
                          </span>
                        </div>
                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                            title="Hapus baris komponen"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Form: Live Summary Estimasi Modal HPP per Satuan Target */}
            <div className="flex flex-col items-end justify-between gap-4 border-t border-slate-100 pt-4 md:flex-row md:items-center">
              <div className="flex items-start gap-2.5 text-xs text-slate-500">
                <Calculator
                  size={17}
                  className="mt-0.5 shrink-0 text-slate-400"
                />
                <div>
                  <div className="font-semibold text-slate-700">
                    Kalkulasi Otomatis HPP per Satuan Target
                  </div>
                  <p className="mt-0.5">
                    Total biaya seluruh komponen dibagi dengan Target Volume (
                    <code>
                      {formatRupiah(liveHpp.totalBiayaBatch)} &divide;{" "}
                      {liveHpp.volumeAman || 0} {watchedSatuanTarget}
                    </code>
                    ).
                  </p>
                </div>
              </div>

              <div className="w-full rounded-2xl bg-slate-900 p-4 text-white md:w-96">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Total Modal 1 Batch ({fields.length} komponen)</span>
                  <span className="font-mono font-semibold text-white">
                    {formatRupiah(liveHpp.totalBiayaBatch)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-300">
                  <span>Target Volume Racikan</span>
                  <span className="font-mono font-semibold text-white">
                    {liveHpp.volumeAman} {watchedSatuanTarget}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-slate-700 pt-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                    Estimasi HPP / {watchedSatuanTarget}
                  </span>
                  <span className="font-mono text-base font-bold text-emerald-400">
                    {formatRupiah(liveHpp.hppPerSatuan)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={tutupForm}
                    className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    <Save size={15} />
                    {isSubmitting ? "Menyimpan..." : "Simpan Resep Mixing"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Daftar Resep Produk Mixing */}
      <div className="grid grid-cols-1 gap-4">
        {produkTersaring.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
            <FlaskConical size={38} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Belum ada resep produk mixing
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Klik &ldquo;Buat Resep Mixing Baru&rdquo; untuk menyusun komposisi bahan murni dan menghitung HPP.
            </p>
          </div>
        ) : (
          produkTersaring.map((produk) => (
            <div
              key={produk.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
                    {produk.kodeProdukBersih}
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {produk.namaProduk}
                  </h3>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    Target: {produk.targetVolume} {produk.satuanTarget}
                  </span>
                  <Badge level={produk.isActive ? "HIJAU" : "ABU"}>
                    {produk.isActive ? "AKTIF" : "NONAKTIF"}
                  </Badge>
                  {produk.hasInactiveBahan && (
                    <Badge level="KUNING">Ada Bahan Komponen Nonaktif</Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">
                      Total Batch:{" "}
                      <span className="font-mono font-semibold text-slate-700">
                        {formatRupiah(produk.totalBiayaBatch)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-900">
                      HPP Modal:{" "}
                      <span className="font-mono text-sm font-bold text-emerald-700">
                        {formatRupiah(produk.hppPerSatuan)}
                      </span>{" "}
                      / {produk.satuanTarget}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => bukaFormEdit(produk)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil size={13} />
                      {produk.isActive ? "Edit Resep" : "Aktifkan / Edit Resep"}
                    </button>
                    {produk.isActive && (
                      <button
                        type="button"
                        disabled={pendingDelete}
                        title="Soft Delete (Nonaktifkan resep produk mixing & bebaskan kode unik)"
                        onClick={() => handleHapus(produk)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={13} />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Tabel Rincian Komponen Resep */}
              <div className="overflow-x-auto px-5 py-3">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="py-1.5">Kode Bahan</th>
                      <th className="py-1.5">Nama Bahan Murni</th>
                      <th className="py-1.5 text-right">Harga Supplier</th>
                      <th className="py-1.5 text-right">Takaran Batch</th>
                      <th className="py-1.5 text-right">Subtotal Modal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {produk.komponen.map((k) => (
                      <tr key={k.id}>
                        <td className="py-2 font-mono font-semibold text-slate-700">
                          {k.kodeBahan}
                        </td>
                        <td className="py-2 font-medium text-slate-900">
                          <span>{k.namaBahan}</span>
                          {!k.isBahanActive && (
                            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              BAHAN NONAKTIF
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-right font-mono text-slate-600">
                          {formatRupiah(k.hargaSupplier)} / {k.satuanBahan}
                        </td>
                        <td className="py-2 text-right font-mono font-semibold text-slate-800">
                          {k.takaran.toLocaleString("id-ID")} {k.satuanBahan}
                        </td>
                        <td className="py-2 text-right font-mono font-bold text-slate-900">
                          {formatRupiah(k.subtotalBiaya)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
