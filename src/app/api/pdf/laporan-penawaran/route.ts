import { buildFilterPdfFilename, servePdfResponse } from "@/lib/pdf";
import { prisma } from "@/lib/db";
import { getSuratPenawaranList } from "@/modules/penawaran/queries";
import { renderRekapPenawaranHtml } from "@/modules/penawaran/pdf/template-rekap-penawaran";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const customer = searchParams.get("customer") ?? "";
  const barang = searchParams.get("barang") ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";

  const filterParts = [
    customer.trim() || null,
    barang.trim() || null,
  ].filter(Boolean);
  const dynamicFilename = buildFilterPdfFilename(
    "Rekap-Penawaran",
    filterParts.length > 0 ? filterParts : ["Semua"],
    { dari: startDate || null, sampai: endDate || null }
  );

  return servePdfResponse({
    filename: dynamicFilename,
    landscape: true,
    permission: "penawaran",
    renderHtml: async (ctx) => {
      const [rawRows, supplierNames, customerNames] = await Promise.all([
        getSuratPenawaranList({
          customer,
          barang,
          startDate,
          endDate,
        }),
        ctx.isSuperAdmin
          ? Promise.resolve([])
          : prisma.supplier.findMany({ select: { namaPt: true } }),
        ctx.isSuperAdmin
          ? Promise.resolve([])
          : prisma.customer.findMany({ select: { nama: true } }),
      ]);

      let rows = rawRows;
      if (!ctx.isSuperAdmin) {
        const suppSet = new Set(supplierNames.map((s) => s.namaPt.trim().toLowerCase()));
        const custSet = new Set(customerNames.map((c) => c.nama.trim().toLowerCase()));
        rows = rawRows.filter((r) => {
          if (!r.namaSales) {
            const key = r.namaCustomer.trim().toLowerCase();
            if (suppSet.has(key) && !custSet.has(key)) return false;
          }
          return true;
        });
      }

      return renderRekapPenawaranHtml(rows, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        customer: customer || undefined,
        showInternalMetrics: ctx.isSuperAdmin,
      });
    },
  });
}
