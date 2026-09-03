import { auth } from "@/lib/auth";
import { htmlToPdf } from "@/lib/pdf";
import { getLaporanAuditParkir } from "@/modules/analitik/queries";
import { renderLaporanAuditParkirHtml } from "@/modules/analitik/pdf/template-parkir";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const data = await getLaporanAuditParkir({
    dari: sp.get("dari") ?? undefined,
    sampai: sp.get("sampai") ?? undefined,
  });

  try {
    const pdf = await htmlToPdf(renderLaporanAuditParkirHtml(data));
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="audit-parkir.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("Gagal merender PDF Audit Parkir:", e);
    return new Response("Gagal merender PDF Audit Parkir.", { status: 500 });
  }
}