import { resolveCabangScope } from "@/lib/auth-guard";
import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getBukuKas } from "@/modules/kas/queries";
import { renderBukuKasHtml } from "@/modules/kas/pdf/template";
import { periodeDefault } from "@/modules/analitik/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const def = periodeDefault();
  return serveHtmlPreviewResponse(async (ctx) => {
    const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
    return renderBukuKasHtml(
      await getBukuKas(
        sp.get("dari") || def.dari,
        sp.get("sampai") || def.sampai,
        cabangId
      )
    );
  }, "kas");
}
