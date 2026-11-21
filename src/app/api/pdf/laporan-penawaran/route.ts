import { servePdfResponse } from "@/lib/pdf";
import { getSuratPenawaranList } from "@/modules/penawaran/queries";
import { renderRekapPenawaranHtml } from "@/modules/penawaran/pdf/template-rekap-penawaran";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const customer = searchParams.get("customer") ?? "";
  const barang = searchParams.get("barang") ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";

  return servePdfResponse({
    filename: `rekap-penawaran${startDate ? `-${startDate}` : ""}${endDate ? `-sd-${endDate}` : ""}.pdf`,
    landscape: true,
    renderHtml: async () => {
      const rows = await getSuratPenawaranList({
        customer,
        barang,
        startDate,
        endDate,
      });

      return renderRekapPenawaranHtml(rows, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        customer: customer || undefined,
      });
    },
  });
}
