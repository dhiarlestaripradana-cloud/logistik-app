import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getSupplierMasterList } from "@/modules/penawaran/queries";
import { renderLaporanSupplierHtml } from "@/modules/penawaran/pdf/template-supplier";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const tgl = formatDateInputWIB(todayDateWIB());
  return servePdfResponse({
    filename: buildFilterPdfFilename("Master-Supplier", [], {
      dari: tgl,
      sampai: tgl,
    }),
    landscape: true,
    permission: "supplier",
    renderHtml: async () => {
      const suppliers = await getSupplierMasterList();
      return renderLaporanSupplierHtml(suppliers);
    },
  });
}
