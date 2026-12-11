import { notFound } from "next/navigation";
import { getRiwayatDetailDriver } from "@/modules/laporan/queries";
import { DriverRiwayatDetail } from "@/modules/laporan/components/driver-riwayat-detail";

export const dynamic = "force-dynamic";

export default async function RiwayatDetailDriverPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Query sudah men-scope driverId dari session (Anti-IDOR).
  const detail = await getRiwayatDetailDriver(id);
  if (!detail) notFound();

  return <DriverRiwayatDetail d={detail} />;
}
