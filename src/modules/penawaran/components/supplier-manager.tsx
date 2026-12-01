"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  Save,
  AlertCircle,
  CheckCircle2,
  Package,
  Phone,
  User,
  MapPin,
  Eye,
  Printer,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { SupplierSchema, type SupplierInput } from "../schema";
import { saveSupplier, deleteSupplier } from "../actions";
import type { SupplierMasterDTO } from "../queries";

export function SupplierManager({
  initialRows,
}: {
  initialRows: SupplierMasterDTO[];
}) {
  const router = useRouter();
  const [cari, setCari] = useState("");
  const [modalFormTerbuka, setModalFormTerbuka] = useState(false);
  const [sedangEdit, setSedangEdit] = useState<SupplierMasterDTO | null>(null);
  const [supplierBarangModal, setSupplierBarangModal] =
    useState<SupplierMasterDTO | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pendingDelete, startDeleteTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SupplierInput>({
    resolver: zodResolver(SupplierSchema),
    defaultValues: {
      id: "",
      namaPt: "",
      pic: "",
      kontak: "",
      alamat: "",
    },
  });

  const rowsTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return initialRows;
    return initialRows.filter(
      (r) =>
        r.namaPt.toLowerCase().includes(q) ||
        (r.pic ?? "").toLowerCase().includes(q) ||
        (r.kontak ?? "").toLowerCase().includes(q) ||
        (r.alamat ?? "").toLowerCase().includes(q) ||
        r.barangList.some(
          (b) =>
            b.nama.toLowerCase().includes(q) ||
            b.kodeBahanBersih.toLowerCase().includes(q)
        )
    );
  }, [initialRows, cari]);

  const bukaModalTambah = () => {
    setSedangEdit(null);
    setServerError(null);
    reset({
      id: "",
      namaPt: "",
      pic: "",
      kontak: "",
      alamat: "",
    });
    setModalFormTerbuka(true);
  };

  const bukaModalEdit = (row: SupplierMasterDTO) => {
    setSedangEdit(row);
    setServerError(null);
    reset({
      id: row.id,
      namaPt: row.namaPt,
      pic: row.pic ?? "",
      kontak: row.kontak ?? "",
      alamat: row.alamat ?? "",
    });
    setModalFormTerbuka(true);
  };

  const tutupModalForm = () => {
    setModalFormTerbuka(false);
    setSedangEdit(null);
    setServerError(null);
  };

  const onSubmit = async (data: SupplierInput) => {
    setServerError(null);
    setPesanSukses(null);

    const res = await saveSupplier(data);
    if (!res.success) {
      setServerError(res.error);
      return;
    }

    setPesanSukses(
      sedangEdit
        ? `Supplier "${data.namaPt}" berhasil diperbarui.`
        : `Supplier "${data.namaPt}" berhasil ditambahkan.`
    );
    tutupModalForm();
    router.refresh();
  };

  const handleHapus = (row: SupplierMasterDTO) => {
    const infoBarang =
      row.jumlahBarangTotal > 0
        ? `\n\nCatatan: ${row.jumlahBarangTotal} bahan murni yang tertaut ke supplier ini akan otomatis dilepas relasinya (tetap aman di katalog).`
        : "";
    if (
      !window.confirm(
        `Hapus supplier "${row.namaPt}" dari Master Supplier?${infoBarang}`
      )
    ) {
      return;
    }

    setServerError(null);
    setPesanSukses(null);
    startDeleteTransition(async () => {
      const res = await deleteSupplier(row.id);
      if (!res.success) {
        setServerError(res.error);
        return;
      }
      setPesanSukses(`Supplier "${row.namaPt}" berhasil dihapus.`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {/* Banner Error / Sukses */}
      {serverError && !modalFormTerbuka && (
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

      {/* Toolbar Pencarian & Tombol Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama PT, PIC, kontak, atau bahan..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3.5 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.open("/api/pdf/laporan-supplier", "_blank")}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Printer size={16} />
            Cetak PDF Supplier
          </button>

          <button
            type="button"
            onClick={bukaModalTambah}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus size={16} />
            Tambah Supplier
          </button>
        </div>
      </div>

      {/* Tabel Master Supplier */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {rowsTersaring.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Building2 size={38} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Belum ada data supplier yang terdaftar
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Tambahkan PT pemasok bahan kimia murni untuk melacak sumber barang dan riwayat harga.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Nama PT Supplier</th>
                  <th className="px-4 py-3">PIC</th>
                  <th className="px-4 py-3">Kontak</th>
                  <th className="px-4 py-3">Alamat</th>
                  <th className="px-4 py-3 text-center">Bahan Disuplai</th>
                  <th className="px-4 py-3 text-center">Diperbarui</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rowsTersaring.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Building2 size={15} className="shrink-0 text-slate-400" />
                        <span>{row.namaPt}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.pic ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <User size={13} className="text-slate-400" />
                          {row.pic}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.kontak ? (
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                          <Phone size={13} className="text-slate-400" />
                          {row.kontak}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                      {row.alamat ? (
                        <div className="flex items-start gap-1.5">
                          <MapPin
                            size={13}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <span className="whitespace-normal break-words">
                            {row.alamat}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge
                        level={row.jumlahBarangAktif > 0 ? "BIRU" : "ABU"}
                      >
                        {row.jumlahBarangAktif} aktif
                        {row.jumlahBarangTotal > row.jumlahBarangAktif
                          ? ` (${row.jumlahBarangTotal} total)`
                          : ""}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-500">
                      {row.updatedAtLabel}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSupplierBarangModal(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                        >
                          <Eye size={13} />
                          Lihat Barang ({row.jumlahBarangTotal})
                        </button>
                        <button
                          type="button"
                          onClick={() => bukaModalEdit(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={pendingDelete}
                          onClick={() => handleHapus(row)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 size={13} />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Lihat Barang yang Disuplai oleh PT */}
      {supplierBarangModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daftar Bahan Murni — {supplierBarangModal.namaPt}
                </h2>
                <p className="text-xs text-slate-500">
                  PIC: {supplierBarangModal.pic || "—"} · Kontak:{" "}
                  {supplierBarangModal.kontak || "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupplierBarangModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {supplierBarangModal.barangList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center">
                <Package size={32} className="mx-auto text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">
                  Belum ada Bahan Murni yang dikaitkan ke PT ini
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Buka menu Katalog Bahan Murni dan pilih &ldquo;
                  {supplierBarangModal.namaPt}&rdquo; pada kolom Supplier.
                </p>
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Kode</th>
                      <th className="px-4 py-2.5">Nama Bahan Murni</th>
                      <th className="px-4 py-2.5 text-center">Satuan</th>
                      <th className="px-4 py-2.5 text-right">
                        Harga Supplier Terkini
                      </th>
                      <th className="px-4 py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {supplierBarangModal.barangList.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-900">
                          {b.kodeBahanBersih}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {b.nama}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {b.satuan}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs font-bold text-slate-900">
                          {formatRupiah(b.hargaSupplier)}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <Badge level={b.isActive ? "HIJAU" : "ABU"}>
                            {b.isActive ? "AKTIF" : "NONAKTIF"}
                          </Badge>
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
                onClick={() => setSupplierBarangModal(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Form Tambah / Edit Supplier */}
      {modalFormTerbuka && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {sedangEdit
                    ? `Edit Supplier (${sedangEdit.namaPt})`
                    : "Tambah Supplier Baru"}
                </h2>
                <p className="text-xs text-slate-500">
                  Data PT Supplier digunakan untuk pemilihan pemasok Bahan Murni dan pencatatan Riwayat Harga.
                </p>
              </div>
              <button
                type="button"
                onClick={tutupModalForm}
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

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama PT Supplier <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: PT Kimia Raya Indonesia"
                  {...register("namaPt")}
                  className={cn(
                    "w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none",
                    errors.namaPt
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-300 focus:border-slate-900"
                  )}
                />
                {errors.namaPt && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.namaPt.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nama PIC (Sales / Kontak)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Bpk. Hendra"
                    {...register("pic")}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor Kontak / Telepon / WA
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 0812-3456-7890"
                    {...register("kontak")}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alamat Gudang / Kantor Supplier
                </label>
                <textarea
                  rows={3}
                  placeholder="Contoh: Kawasan Industri Jababeka Blok C-12, Cikarang"
                  {...register("alamat")}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={tutupModalForm}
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
                  {isSubmitting ? "Menyimpan..." : "Simpan Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
