import { servePdfResponse } from "@/lib/pdf";
import { getLaporanOperasional } from "@/modules/analitik/queries";
import { renderLaporanOperasionalHtml } from "@/modules/analitik/pdf/template-operasional";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;

  return servePdfResponse({
    filename: "laporan-operasional.pdf",
    landscape: true,
    renderHtml: async () => {
      const data = await getLaporanOperasional({
        dari: sp.get("dari") ?? undefined,
        sampai: sp.get("sampai") ?? undefined,
        driverId: sp.get("driverId") ?? undefined,
        kendaraanId: sp.get("kendaraanId") ?? undefined,
      });
      return renderLaporanOperasionalHtml(data);
    },
  });
}
