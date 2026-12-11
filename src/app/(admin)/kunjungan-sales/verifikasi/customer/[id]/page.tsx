import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePagePermission } from "@/lib/auth-guard";
import { getPendingCustomerById } from "@/modules/customer/queries";
import { VerifikasiCustomerDetail } from "@/modules/customer/components/verifikasi-customer-detail";

export const dynamic = "force-dynamic";

export default async function VerifikasiCustomerBaruPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("kunjungan_sales");
  if (!ctx.isSuperAdmin) redirect("/kunjungan-sales");

  const { id } = await params;
  const pendingItem = await getPendingCustomerById(id);

  if (pendingItem) {
    return <VerifikasiCustomerDetail item={pendingItem} />;
  }

  // Jika sudah diproses sebelumnya, tampilkan info statusnya dengan rapi
  const existing = await prisma.customer.findUnique({
    where: { id },
    select: {
      nama: true,
      kodeCustomer: true,
      statusVerifikasi: true,
      catatanVerifikasi: true,
    },
  });
  if (!existing) notFound();

  return (
    <div className="max-w-3xl space-y-4">
      <Link
        href="/kunjungan-sales?tab=verifikasi"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={14} /> Kembali ke Antrian Verifikasi Sales
      </Link>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 size={32} className="mx-auto text-emerald-700" />
        <h1 className="mt-2 text-lg font-bold text-slate-900">
          Pengajuan Customer {existing.nama} ({existing.kodeCustomer}) Sudah Diproses
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Status saat ini: <b>{existing.statusVerifikasi}</b>
        </p>
        {existing.catatanVerifikasi && (
          <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-700">
            Catatan: {existing.catatanVerifikasi}
          </p>
        )}
      </div>
    </div>
  );
}
