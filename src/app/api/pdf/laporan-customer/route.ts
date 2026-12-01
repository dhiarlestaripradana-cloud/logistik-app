import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getCustomerList } from "@/modules/customer/queries";
import { renderLaporanCustomerHtml } from "@/modules/customer/pdf/template-customer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Master-Customer", [], {
      dari: tgl,
      sampai: tgl,
    }),
    permission: "customer",
    renderHtml: async () => {
      const customers = await getCustomerList();
      return renderLaporanCustomerHtml(customers);
    },
  });
}
