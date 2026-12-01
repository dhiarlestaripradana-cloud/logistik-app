import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import {
  getLaporanAuditParkir,
  resolveLaporanFilterParts,
} from "@/modules/analitik/queries";
import { renderLaporanAuditParkirHtml } from "@/modules/analitik/pdf/template-parkir";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;

  return servePdfResponse({
    filename: "audit-parkir.pdf",
    permission: "laporan",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const dari = sp.get("dari") ?? undefined;
      const sampai = sp.get("sampai") ?? undefined;
      const kendaraanId = sp.get("kendaraanId") ?? undefined;
      const driverId = sp.get("driverId") ?? undefined;

      const [data, meta] = await Promise.all([
        getLaporanAuditParkir({ dari, sampai, kendaraanId, driverId, cabangId }),
        resolveLaporanFilterParts({
          dari,
          sampai,
          cabangId,
          driverId,
          kendaraanId,
        }),
      ]);
      return {
        html: renderLaporanAuditParkirHtml(data),
        filename: buildFilterPdfFilename("Audit-Parkir", meta.parts, {
          dari: meta.dari,
          sampai: meta.sampai,
        }),
      };
    },
  });
}
