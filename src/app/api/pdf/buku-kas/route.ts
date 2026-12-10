import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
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
    permission: "kas",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const rawMetode = sp.get("metodeKas");
      const metodeKas =
        rawMetode === "TUNAI" || rawMetode === "REKENING" ? rawMetode : null;
      const data = await getBukuKas(dari, sampai, cabangId, metodeKas);
      const cabangPart = data.isGabungan ? "Semua-Cabang" : data.cabangLabel;
      const filterParts = [
        cabangPart,
        ...(metodeKas
          ? [metodeKas === "REKENING" ? "Dompet-Rekening" : "Dompet-Tunai"]
          : []),
      ];
      return {
        html: renderBukuKasHtml(data),
        filename: buildFilterPdfFilename("Buku-Kas", filterParts, {
          dari,
          sampai,
        }),
      };
    },
  });
}
