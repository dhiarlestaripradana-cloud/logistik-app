import { notFound, redirect } from "next/navigation";
import { verifyActiveSession } from "@/lib/auth-guard";
import {
  getKunjunganDetailForSales,
  getOpsiKunjunganSales,
} from "@/modules/kunjungan-sales/queries";
import { SalesCheckinClient } from "@/modules/kunjungan-sales/components/sales-checkin-client";

export const dynamic = "force-dynamic";

export default async function SalesCheckinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) redirect("/login");

  const { id } = await params;
  const [kunjungan, opsi] = await Promise.all([
    getKunjunganDetailForSales(id, session.user.id),
    getOpsiKunjunganSales(),
  ]);

  if (!kunjungan) {
    notFound();
  }

  return (
    <SalesCheckinClient
      kunjungan={kunjungan}
      salesNama={session.user.nama}
      barangTrialList={opsi.barangTrialList}
    />
  );
}
