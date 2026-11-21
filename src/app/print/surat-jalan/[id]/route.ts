import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getPerjalananDetail } from "@/modules/perjalanan/queries";
import { renderSuratJalanHtml } from "@/modules/perjalanan/pdf/template";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return serveHtmlPreviewResponse(async () => {
    const detail = await getPerjalananDetail(id);
    if (!detail) return new Response("Surat Jalan tidak ditemukan.", { status: 404 });
    return renderSuratJalanHtml(detail);
  });
}
