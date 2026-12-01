import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import {
  getLaporanOperasional,
  resolveLaporanFilterParts,
} from "@/modules/analitik/queries";
import { renderLaporanOperasionalHtml } from "@/modules/analitik/pdf/template-operasional";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;

  return servePdfResponse({
    filename: "laporan-operasional.pdf",
    landscape: true,
    permission: "laporan",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const dari = sp.get("dari") ?? undefined;
      const sampai = sp.get("sampai") ?? undefined;
      const driverId = sp.get("driverId") ?? undefined;
      const kendaraanId = sp.get("kendaraanId") ?? undefined;

      const [data, meta] = await Promise.all([
        getLaporanOperasional({ dari, sampai, driverId, kendaraanId, cabangId }),
        resolveLaporanFilterParts({
          dari,
          sampai,
          cabangId,
          driverId,
          kendaraanId,
        }),
      ]);
      return {
        html: renderLaporanOperasionalHtml(data),
        filename: buildFilterPdfFilename("Laporan-Operasional", meta.parts, {
          dari: meta.dari,
          sampai: meta.sampai,
        }),
      };
    },
  });
}
