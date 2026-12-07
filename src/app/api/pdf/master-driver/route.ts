import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getDriverList } from "@/modules/driver/queries";
import { renderLaporanDriverHtml } from "@/modules/driver/pdf/template-driver";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Master-Driver", [], {
      dari: tgl,
      sampai: tgl,
    }),
    landscape: true,
    permission: "driver",
    renderHtml: async () => {
      const drivers = await getDriverList();
      return renderLaporanDriverHtml(drivers);
    },
  });
}
