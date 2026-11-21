import { servePdfResponse } from "@/lib/pdf";
import { getSupplierMasterList } from "@/modules/penawaran/queries";
import { renderLaporanSupplierHtml } from "@/modules/penawaran/pdf/template-supplier";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return servePdfResponse({
    filename: "master-supplier.pdf",
    renderHtml: async () => {
      const suppliers = await getSupplierMasterList();
      return renderLaporanSupplierHtml(suppliers);
    },
  });
}
