import { servePdfResponse } from "@/lib/pdf";
import { getLaporanDriver } from "@/modules/analitik/queries";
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
    renderHtml: async () => {
      const data = await getLaporanDriver({
        dari: sp.get("dari") ?? undefined,
        sampai: sp.get("sampai") ?? undefined,
        driverId,
        kendaraanId: sp.get("kendaraanId") ?? undefined,
      });
      if (!data) {
        return new Response("Driver tidak ditemukan.", { status: 404 });
      }
      return renderLaporanDriverHtml(data);
    },
  });
}
