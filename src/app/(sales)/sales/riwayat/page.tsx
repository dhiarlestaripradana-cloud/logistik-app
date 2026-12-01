import { redirect } from "next/navigation";
import { verifyActiveSession } from "@/lib/auth-guard";
import { getKunjunganForSalesMobile } from "@/modules/kunjungan-sales/queries";
import { SalesRiwayatClient } from "@/modules/kunjungan-sales/components/sales-riwayat-client";

export const dynamic = "force-dynamic";

export default async function SalesRiwayatPage() {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) redirect("/login");

  const { riwayat } = await getKunjunganForSalesMobile(session.user.id);

  return <SalesRiwayatClient riwayat={riwayat} />;
}
