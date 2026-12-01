import { redirect } from "next/navigation";
import { verifyActiveSession } from "@/lib/auth-guard";
import {
  getKunjunganForSalesMobile,
  getOpsiKunjunganSales,
} from "@/modules/kunjungan-sales/queries";
import { SalesJadwalClient } from "@/modules/kunjungan-sales/components/sales-jadwal-client";

export const dynamic = "force-dynamic";

export default async function SalesHomePage() {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) redirect("/login");

  const [{ jadwalAktif }, opsi] = await Promise.all([
    getKunjunganForSalesMobile(session.user.id),
    getOpsiKunjunganSales(),
  ]);

  return (
    <SalesJadwalClient
      jadwalAktif={jadwalAktif}
      customers={opsi.customers}
    />
  );
}
