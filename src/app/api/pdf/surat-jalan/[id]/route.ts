import { assertCabangAccess } from "@/lib/auth-guard";
import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { getPerjalananDetail } from "@/modules/perjalanan/queries";
import { renderSuratJalanHtml } from "@/modules/perjalanan/pdf/template";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  return servePdfResponse({
    filename: `surat-jalan-${id}.pdf`,
    permission: "perjalanan",
    renderHtml: async (ctx) => {
      const detail = await getPerjalananDetail(id);
      if (!detail) {
        return new Response("Surat Jalan tidak ditemukan.", { status: 404 });
      }
      try {
        assertCabangAccess(ctx, detail.cabangId);
      } catch {
        return new Response("Akses ditolak: Surat Jalan milik cabang lain.", { status: 403 });
      }
      return {
        html: renderSuratJalanHtml(detail),
        filename: buildFilterPdfFilename(
          "Surat-Jalan",
          [detail.nomorSj, detail.driverNama],
          {
            dari: detail.tanggalBerangkatInput,
            sampai: detail.tanggalBerangkatInput,
          }
        ),
      };
    },
  });
}
