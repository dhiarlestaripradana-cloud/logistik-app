import { servePdfResponse } from "@/lib/pdf";
import { getManifestDiterbitkan } from "@/modules/perjalanan/queries";
import { renderManifestHtml } from "@/modules/perjalanan/pdf/template-manifest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return servePdfResponse({
    filename: `manifest-aktif-${Date.now()}.pdf`,
    renderHtml: async () => renderManifestHtml(await getManifestDiterbitkan()),
  });
}
