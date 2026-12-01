import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import {
  getAnalitik,
  resolveLaporanFilterParts,
} from "@/modules/analitik/queries";
import { renderLaporanAuditHtml } from "@/modules/analitik/pdf/template";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;

  return servePdfResponse({
    filename: "laporan-audit.pdf",
    landscape: true,
    permission: "laporan",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const dari = sp.get("dari") ?? undefined;
      const sampai = sp.get("sampai") ?? undefined;
      const kendaraanId = sp.get("kendaraanId") ?? undefined;
      const driverId = sp.get("driverId") ?? undefined;

      const [d, meta] = await Promise.all([
        getAnalitik({ dari, sampai, kendaraanId, driverId, cabangId }),
        resolveLaporanFilterParts({
          dari,
          sampai,
          cabangId,
          driverId,
          kendaraanId,
        }),
      ]);
      return {
        html: renderLaporanAuditHtml(d, sp.get("label") ?? ""),
        filename: buildFilterPdfFilename("Laporan-Audit", meta.parts, {
          dari: meta.dari,
          sampai: meta.sampai,
        }),
      };
    },
  });
}
