import { prisma } from "@/lib/db";
import { resolveCabangScope } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getManifestDiterbitkan } from "@/modules/perjalanan/queries";
import { renderManifestHtml } from "@/modules/perjalanan/pdf/template-manifest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  return servePdfResponse({
    filename: "manifest-aktif.pdf",
    permission: "perjalanan",
    renderHtml: async (ctx) => {
      const cabangId = resolveCabangScope(ctx, sp.get("cabangId"));
      const [manifestData, cabangRow] = await Promise.all([
        getManifestDiterbitkan(cabangId),
        cabangId
          ? prisma.cabang.findUnique({
              where: { id: cabangId },
              select: { nama: true },
            })
          : Promise.resolve(null),
      ]);
      const tglIso = formatDateInputWIB(todayDateWIB());
      return {
        html: renderManifestHtml(manifestData),
        filename: buildFilterPdfFilename(
          "Manifest-Aktif",
          [cabangRow?.nama ? `Cabang-${cabangRow.nama}` : "Semua-Cabang"],
          { dari: tglIso, sampai: tglIso }
        ),
      };
    },
  });
}
