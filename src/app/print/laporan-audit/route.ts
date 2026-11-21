import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getAnalitik } from "@/modules/analitik/queries";
import { renderLaporanAuditHtml } from "@/modules/analitik/pdf/template";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return serveHtmlPreviewResponse(async () => {
    const d = await getAnalitik({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      kendaraanId: sp.get("kendaraanId") ?? undefined,
      driverId: sp.get("driverId") ?? undefined,
    });
    return renderLaporanAuditHtml(d, sp.get("label") ?? "");
  });
}
