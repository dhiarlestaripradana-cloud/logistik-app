import { servePdfResponse } from "@/lib/pdf";
import { getSjEksternalDetail } from "@/modules/sj-eksternal/queries";
import { renderSjEksternalHtml } from "@/modules/sj-eksternal/pdf/template";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  return servePdfResponse({
    filename: `sj-eksternal-${id}.pdf`,
    renderHtml: async () => {
      const detail = await getSjEksternalDetail(id);
      if (!detail) {
        return new Response("Surat Jalan Eksternal tidak ditemukan.", { status: 404 });
      }
      return renderSjEksternalHtml(detail);
    },
  });
}
