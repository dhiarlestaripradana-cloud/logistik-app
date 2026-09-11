import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db"; // Nah ini udah pake jalur yang bener
import { htmlToPdf } from "@/lib/pdf";
import { renderLaporanKendaraanHtml } from "@/modules/kendaraan/pdf/template-kendaraan";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return new Response("Tidak berwenang", { status: 401 });
  }

  try {
    // Tarik semua kendaraan dari database
    const kendaraan = await prisma.kendaraan.findMany({
      orderBy: { nomorPolisi: "asc" }
    });

    // Render HTML ke PDF via Puppeteer
    const pdf = await htmlToPdf(renderLaporanKendaraanHtml(kendaraan));
    
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="status-armada.pdf"`,
      },
    });
  } catch (e) {
    console.error("Gagal cetak PDF Armada:", e);
    return new Response("Gagal merender PDF.", { status: 500 });
  }
}