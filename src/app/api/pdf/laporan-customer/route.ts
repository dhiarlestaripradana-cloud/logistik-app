import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { getCustomerRekapBulanan } from "@/modules/customer/queries";
import { renderLaporanCustomerHtml } from "@/modules/customer/pdf/template-customer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const bulanParam = sp.get("bulan");

  return servePdfResponse({
    filename: "Master-Customer.pdf",
    landscape: true,
    permission: "customer",
    renderHtml: async () => {
      const rekap = await getCustomerRekapBulanan(bulanParam);
      return {
        html: renderLaporanCustomerHtml(rekap.customers, rekap.bulanLabel),
        filename: buildFilterPdfFilename("Master-Customer", [rekap.bulanLabel]),
      };
    },
  });
}
