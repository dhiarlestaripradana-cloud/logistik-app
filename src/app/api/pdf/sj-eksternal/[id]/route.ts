import { assertCabangAccess } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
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
    permission: "sj_eksternal",
    renderHtml: async (ctx) => {
      const detail = await getSjEksternalDetail(id);
      if (!detail) {
        return new Response("Surat Jalan Eksternal tidak ditemukan.", { status: 404 });
      }
      try {
        assertCabangAccess(ctx, detail.cabangId);
      } catch {
        return new Response("Akses ditolak: dokumen milik cabang lain.", { status: 403 });
      }
      return {
        html: renderSjEksternalHtml(detail),
        filename: buildFilterPdfFilename(
          "SJ-Eksternal",
          [detail.nomorSj, detail.customer],
          { dari: detail.tanggalISO, sampai: detail.tanggalISO }
        ),
      };
    },
  });
}
