import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth-guard";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import {
  getKatalogPenawaran,
  getSuratPenawaranById,
} from "@/modules/penawaran/queries";
import { FormPenawaranBaru } from "@/modules/penawaran/components/form-penawaran-baru";

export const dynamic = "force-dynamic";

export default async function EditPenawaranPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [katalog, penawaran] = await Promise.all([
    getKatalogPenawaran(),
    getSuratPenawaranById(id),
  ]);

  if (!penawaran) {
    notFound();
  }

  // Pastikan jika penawaran lama memakai barang yang sudah di-soft-delete, tetap ada di opsi
  const produkIdsSet = new Set(katalog.produkList.map((p) => p.id));
  const bahanIdsSet = new Set(katalog.bahanList.map((b) => b.id));

  const extraProduk = penawaran.items
    .filter((it) => it.produkId && !produkIdsSet.has(it.produkId))
    .map((it) => ({
      id: it.produkId!,
      kodeProduk: it.kodeBarang,
      namaProduk: it.namaBarang,
      targetVolume: 1,
      satuanTarget: it.satuan,
      hppPerSatuan: it.hppSnapshot,
      jumlahKomponen: 1,
    }));

  const extraBahan = penawaran.items
    .filter((it) => it.bahanMurniId && !bahanIdsSet.has(it.bahanMurniId))
    .map((it) => ({
      id: it.bahanMurniId!,
      kodeBahan: it.kodeBarang,
      nama: it.namaBarang,
      satuan: it.satuan,
      hppPerSatuan: it.hppSnapshot,
    }));

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/penawaran"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            aria-label="Kembali ke daftar penawaran"
          >
            <ChevronLeft size={18} />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Edit Surat Penawaran ({penawaran.nomorSurat})
            </h1>
            <p className="text-xs text-slate-500">
              Ubah Status (DRAFT / DEAL), Nama Sales, PIC Customer, maupun rincian barang penawaran.
            </p>
          </div>
        </div>
      </div>

      <FormPenawaranBaru
        produkList={[...katalog.produkList, ...extraProduk]}
        bahanList={[...katalog.bahanList, ...extraBahan]}
        customerList={katalog.customerList}
        supplierList={katalog.supplierList}
        defaultTanggal={formatDateInputWIB(todayDateWIB())}
        initialData={penawaran}
      />
    </div>
  );
}
