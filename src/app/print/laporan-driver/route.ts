import { resolveCabangScope } from "@/lib/auth-guard";
import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getLaporanDriver } from "@/modules/analitik/queries";
import { renderLaporanDriverHtml } from "@/modules/analitik/pdf/template-driver";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const driverId = sp.get("driverId");

  return serveHtmlPreviewResponse(async (ctx) => {
    if (!driverId) return new Response("Parameter driverId wajib.", { status: 400 });
    const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
    const data = await getLaporanDriver({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      driverId,
      kendaraanId: sp.get("kendaraanId") ?? undefined,
      cabangId,
    });
    if (!data) return new Response("Driver tidak ditemukan.", { status: 404 });
    return renderLaporanDriverHtml(data);
  }, "laporan");
}
