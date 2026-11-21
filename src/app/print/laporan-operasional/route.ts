import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getLaporanOperasional } from "@/modules/analitik/queries";
import { renderLaporanOperasionalHtml } from "@/modules/analitik/pdf/template-operasional";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return serveHtmlPreviewResponse(async () => {
    const data = await getLaporanOperasional({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      driverId: sp.get("driverId") ?? undefined,
    });
    return renderLaporanOperasionalHtml(data);
  });
}
