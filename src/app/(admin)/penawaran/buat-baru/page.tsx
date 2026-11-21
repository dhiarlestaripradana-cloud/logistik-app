import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth-guard";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getKatalogPenawaran } from "@/modules/penawaran/queries";
import { FormPenawaranBaru } from "@/modules/penawaran/components/form-penawaran-baru";

export const dynamic = "force-dynamic";

export default async function BuatPenawaranBaruPage() {
  await requireAdmin();
  const katalog = await getKatalogPenawaran();
  const defaultTanggal = formatDateInputWIB(todayDateWIB());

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
              Buat Surat Penawaran Baru
            </h1>
            <p className="text-xs text-slate-500">
              B2B Trading Bahan Murni &amp; Produk Racikan Kimia (Terisolasi dari Buku Kas)
            </p>
          </div>
        </div>
      </div>

      <FormPenawaranBaru
        produkList={katalog.produkList}
        bahanList={katalog.bahanList}
        customerList={katalog.customerList}
        supplierList={katalog.supplierList}
        defaultTanggal={defaultTanggal}
      />
    </div>
  );
}
