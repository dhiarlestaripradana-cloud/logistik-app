import { resolveCabangScope } from "@/lib/auth-guard";
import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getAnalitik } from "@/modules/analitik/queries";
import { renderLaporanAuditHtml } from "@/modules/analitik/pdf/template";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return serveHtmlPreviewResponse(async (ctx) => {
    const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
    const d = await getAnalitik({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      kendaraanId: sp.get("kendaraanId") ?? undefined,
      driverId: sp.get("driverId") ?? undefined,
      cabangId,
    });
    return renderLaporanAuditHtml(d, sp.get("label") ?? "");
  }, "laporan");
}
