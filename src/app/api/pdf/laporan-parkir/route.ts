import { servePdfResponse } from "@/lib/pdf";
import { getLaporanAuditParkir } from "@/modules/analitik/queries";
import { renderLaporanAuditParkirHtml } from "@/modules/analitik/pdf/template-parkir";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;

  return servePdfResponse({
    filename: "audit-parkir.pdf",
    renderHtml: async () => {
      const data = await getLaporanAuditParkir({
        dari: sp.get("dari") ?? undefined,
        sampai: sp.get("sampai") ?? undefined,
        kendaraanId: sp.get("kendaraanId") ?? undefined,
        driverId: sp.get("driverId") ?? undefined,
      });
      return renderLaporanAuditParkirHtml(data);
    },
  });
}
