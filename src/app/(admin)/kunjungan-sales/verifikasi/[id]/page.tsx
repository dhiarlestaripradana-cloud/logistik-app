import { notFound, redirect } from "next/navigation";
import { requirePagePermission } from "@/lib/auth-guard";
import { getKunjunganSalesById } from "@/modules/kunjungan-sales/queries";
import { VerifikasiKunjunganDetail } from "@/modules/kunjungan-sales/components/verifikasi-kunjungan-detail";

export const dynamic = "force-dynamic";

export default async function VerifikasiKunjunganPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("kunjungan_sales");
  const { id } = await params;

  const item = await getKunjunganSalesById(id, ctx.isSuperAdmin);
  if (!item) notFound();

  // Jika masih menunggu verifikasi customer baru -> langsung arahkan ke halaman verifikasi customer baru
  if (item.status === "MENUNGGU_VERIFIKASI_CUSTOMER") {
    if (!ctx.isSuperAdmin) redirect("/kunjungan-sales");
    redirect(`/kunjungan-sales/verifikasi/customer/${item.customerId}`);
  }

  // Verifikasi Nego khusus Super Admin
  if (item.status === "MENUNGGU_VERIFIKASI_NEGO" && !ctx.isSuperAdmin) {
    redirect("/kunjungan-sales");
  }

  return <VerifikasiKunjunganDetail item={item} isSuperAdmin={ctx.isSuperAdmin} />;
}
