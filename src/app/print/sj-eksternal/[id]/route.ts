import { assertCabangAccess } from "@/lib/auth-guard";
import { serveHtmlPreviewResponse } from "@/lib/pdf";
import { getSjEksternalDetail } from "@/modules/sj-eksternal/queries";
import { renderSjEksternalHtml } from "@/modules/sj-eksternal/pdf/template";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  return serveHtmlPreviewResponse(async (ctx) => {
    const detail = await getSjEksternalDetail(id);
    if (!detail) return new Response("Tidak ditemukan.", { status: 404 });
    try {
      assertCabangAccess(ctx, detail.cabangId);
    } catch {
      return new Response("Akses ditolak: dokumen milik cabang lain.", { status: 403 });
    }
    return renderSjEksternalHtml(detail);
  }, "sj_eksternal");
}
