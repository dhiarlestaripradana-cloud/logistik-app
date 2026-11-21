import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getLaporanDriver } from "@/modules/analitik/queries";
import { renderLaporanDriverHtml } from "@/modules/analitik/pdf/template-driver";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const driverId = sp.get("driverId");

  return serveHtmlPreviewResponse(async () => {
    if (!driverId) return new Response("Parameter driverId wajib.", { status: 400 });
    const data = await getLaporanDriver({
      dari: sp.get("dari") ?? undefined,
      sampai: sp.get("sampai") ?? undefined,
      driverId,
    });
    if (!data) return new Response("Driver tidak ditemukan.", { status: 404 });
    return renderLaporanDriverHtml(data);
  });
}
