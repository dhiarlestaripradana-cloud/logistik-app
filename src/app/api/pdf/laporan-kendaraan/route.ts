import { prisma } from "@/lib/db";
import { servePdfResponse } from "@/lib/pdf";
import { renderLaporanKendaraanHtml } from "@/modules/kendaraan/pdf/template-kendaraan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return servePdfResponse({
    filename: "status-armada.pdf",
    renderHtml: async () => {
      const kendaraan = await prisma.kendaraan.findMany({
        orderBy: { nomorPolisi: "asc" },
      });
      return renderLaporanKendaraanHtml(kendaraan);
    },
  });
}
