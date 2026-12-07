import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getSalesList } from "@/modules/sales-user/queries";
import { renderLaporanSalesUserHtml } from "@/modules/sales-user/pdf/template-sales";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Master-Sales", [], {
      dari: tgl,
      sampai: tgl,
    }),
    landscape: true,
    superAdminOnly: true,
    renderHtml: async () => {
      const salesList = await getSalesList();
      return renderLaporanSalesUserHtml(salesList);
    },
  });
}
