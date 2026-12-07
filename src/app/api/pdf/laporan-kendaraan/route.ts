import { prisma } from "@/lib/db";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { renderLaporanKendaraanHtml } from "@/modules/kendaraan/pdf/template-kendaraan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Status-Armada", [], {
      dari: tgl,
      sampai: tgl,
    }),
    landscape: true,
    permission: "kendaraan",
    renderHtml: async () => {
      const kendaraan = await prisma.kendaraan.findMany({
        orderBy: { nomorPolisi: "asc" },
      });
      return renderLaporanKendaraanHtml(kendaraan);
    },
  });
}
