import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requirePagePermission } from "@/lib/auth-guard";
import { getSuratPenawaranDetail } from "@/modules/penawaran/queries";
import { PenawaranDetailView } from "@/modules/penawaran/components/penawaran-detail-view";

export const dynamic = "force-dynamic";

export default async function DetailPenawaranPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("penawaran");
  const { id } = await params;

  const detail = await getSuratPenawaranDetail(id);
  if (!detail) notFound();

  // Proteksi konsisten dengan /penawaran: Admin non-SuperAdmin tidak boleh membuka SPH Nego Supplier
  if (!ctx.isSuperAdmin && !detail.namaSales) {
    const [matchSupp, matchCust] = await Promise.all([
      prisma.supplier.findFirst({
        where: {
          namaPt: { equals: detail.namaCustomer.trim(), mode: "insensitive" },
        },
        select: { id: true },
      }),
      prisma.customer.findFirst({
        where: {
          nama: { equals: detail.namaCustomer.trim(), mode: "insensitive" },
        },
        select: { id: true },
      }),
    ]);
    if (matchSupp && !matchCust) {
      notFound();
    }
  }

  return <PenawaranDetailView d={detail} isSuperAdmin={ctx.isSuperAdmin} />;
}
