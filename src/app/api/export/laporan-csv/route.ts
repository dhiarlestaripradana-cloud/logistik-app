import { requirePermission, resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename } from "@/lib/pdf";
import {
  buatCsv,
  getAnalitik,
  resolveLaporanFilterParts,
} from "@/modules/analitik/queries";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  let ctx;
  try {
    ctx = await requirePermission("laporan");
  } catch {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
  const dari = sp.get("dari") ?? undefined;
  const sampai = sp.get("sampai") ?? undefined;
  const kendaraanId = sp.get("kendaraanId") ?? undefined;
  const driverId = sp.get("driverId") ?? undefined;

  const [d, meta] = await Promise.all([
    getAnalitik({ dari, sampai, kendaraanId, driverId, cabangId }),
    resolveLaporanFilterParts({ dari, sampai, cabangId, driverId, kendaraanId }),
  ]);

  const csvFilename = buildFilterPdfFilename("Laporan-Armada", meta.parts, {
    dari: meta.dari,
    sampai: meta.sampai,
  }).replace(/\.pdf$/i, ".csv");

  return new Response(buatCsv(d), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${csvFilename}"; filename*=UTF-8''${encodeURIComponent(
        csvFilename
      )}`,
      "Cache-Control": "no-store",
    },
  });
}
