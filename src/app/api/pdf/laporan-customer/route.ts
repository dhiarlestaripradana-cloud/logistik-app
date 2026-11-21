import { servePdfResponse } from "@/lib/pdf";
import { getCustomerList } from "@/modules/customer/queries";
import { renderLaporanCustomerHtml } from "@/modules/customer/pdf/template-customer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return servePdfResponse({
    filename: "master-customer.pdf",
    renderHtml: async () => {
      const customers = await getCustomerList();
      return renderLaporanCustomerHtml(customers);
    },
  });
}
