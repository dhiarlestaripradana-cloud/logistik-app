import { resolveCabangScope } from "@/lib/auth-guard";
import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getLaporanOperasional } from "@/modules/analitik/queries";
import { renderLaporanOperasionalHtml } from "@/modules/analitik/pdf/template-operasional";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return serveHtmlPreviewResponse(async (ctx) => {
    const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
    const data = await getLaporanOperasional({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      driverId: sp.get("driverId") ?? undefined,
      kendaraanId: sp.get("kendaraanId") ?? undefined,
      cabangId,
    });
    return renderLaporanOperasionalHtml(data);
  }, "laporan");
}
