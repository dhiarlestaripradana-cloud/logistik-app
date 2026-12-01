import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import {
  getLaporanDriver,
  resolveLaporanFilterParts,
} from "@/modules/analitik/queries";
import { renderLaporanDriverHtml } from "@/modules/analitik/pdf/template-driver";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const driverId = sp.get("driverId") ?? "";

  if (!driverId) {
    return new Response("Parameter driverId wajib diisi.", { status: 400 });
  }

  return servePdfResponse({
    filename: "laporan-driver.pdf",
    landscape: true,
    permission: "laporan",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const dari = sp.get("dari") ?? undefined;
      const sampai = sp.get("sampai") ?? undefined;
      const kendaraanId = sp.get("kendaraanId") ?? undefined;

      const [data, meta] = await Promise.all([
        getLaporanDriver({ dari, sampai, driverId, kendaraanId, cabangId }),
        resolveLaporanFilterParts({
          dari,
          sampai,
          cabangId,
          driverId,
          kendaraanId,
        }),
      ]);
      if (!data) {
        return new Response("Driver tidak ditemukan.", { status: 404 });
      }
      return {
        html: renderLaporanDriverHtml(data),
        filename: buildFilterPdfFilename("Laporan-Driver", meta.parts, {
          dari: meta.dari,
          sampai: meta.sampai,
        }),
      };
    },
  });
}
