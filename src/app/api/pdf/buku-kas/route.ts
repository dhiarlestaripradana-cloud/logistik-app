import { servePdfResponse } from "@/lib/pdf";
import { getBukuKas } from "@/modules/kas/queries";
import { renderBukuKasHtml } from "@/modules/kas/pdf/template";
import { periodeDefault } from "@/modules/analitik/queries";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const def = periodeDefault();
  const dari = sp.get("dari") || def.dari;
  const sampai = sp.get("sampai") || def.sampai;

  return servePdfResponse({
    filename: `buku-kas_${dari}_sd_${sampai}.pdf`,
    landscape: true,
    renderHtml: async () => renderBukuKasHtml(await getBukuKas(dari, sampai)),
  });
}
