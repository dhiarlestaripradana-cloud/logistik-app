import { prisma } from "@/lib/db";
import {
  buildFilterPdfFilename,
  servePdfResponse,
  escapeHtml as esc,
  getLogoDataUri,
} from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import { getKunjunganSalesList } from "@/modules/kunjungan-sales/queries";
import {
  KATEGORI_LABEL,
  STATUS_KUNJUNGAN_LABEL,
} from "@/modules/kunjungan-sales/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const dari = searchParams.get("dari") ?? undefined;
  const sampai = searchParams.get("sampai") ?? undefined;
  const salesId = searchParams.get("salesId") ?? undefined;
  const kategori = searchParams.get("kategori") ?? undefined;
  const status = searchParams.get("status") ?? undefined;

  return servePdfResponse({
    filename: `laporan-kunjungan-sales${dari ? `-${dari}` : ""}.pdf`,
    landscape: true,
    permission: "kunjungan_sales",
    renderHtml: async (ctx) => {
      const [rows, salesUser] = await Promise.all([
        getKunjunganSalesList(
          { dari, sampai, salesId, kategori, status },
          ctx.isSuperAdmin
        ),
        salesId
          ? prisma.user.findUnique({
              where: { id: salesId },
              select: { nama: true },
            })
          : Promise.resolve(null),
      ]);
      const logo = getLogoDataUri();

      const salesParts = [
        salesUser?.nama ?? null,
        kategori && kategori in KATEGORI_LABEL
          ? KATEGORI_LABEL[kategori as keyof typeof KATEGORI_LABEL]
          : null,
        status && status in STATUS_KUNJUNGAN_LABEL
          ? STATUS_KUNJUNGAN_LABEL[status as keyof typeof STATUS_KUNJUNGAN_LABEL]
          : null,
      ].filter(Boolean);
      const dynamicFilename = buildFilterPdfFilename(
        "Laporan-Kunjungan-Sales",
        salesParts.length > 0 ? salesParts : ["Semua-Sales"],
        { dari: dari ?? null, sampai: sampai ?? null }
      );

      const bodyRows = rows
        .map((r, i) => {
          const detailRingkas =
            r.kategori === "TRIAL"
              ? r.trialItems
                  .map((t) => `${t.namaBarang} (${t.qty} ${t.satuan})`)
                  .join(", ") || "-"
              : r.kategori === "PENAWARAN"
                ? [
                    r.nomorPenawaran ? `SPH: ${r.nomorPenawaran}` : "",
                    r.hasilPenawaran === "LANGSUNG_ACC"
                      ? "Langsung ACC"
                      : r.hasilPenawaran === "ADA_NEGO"
                        ? `Nego: ${r.negoItems
                            .map(
                              (n) =>
                                `${n.namaBarang} ${formatRupiah(n.hargaNegoPerSatuan)}/${n.satuan}`
                            )
                            .join("; ")}`
                        : "",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "-"
                : "-";

          const gpsText =
            r.latitude !== null && r.longitude !== null
              ? `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`
              : "Belum check-in";

          return `
            <tr>
              <td class="c">${i + 1}</td>
              <td>
                <div class="b mono">${esc(r.nomorKunjungan)}</div>
                <div class="sub">${esc(r.tanggalJadwal)} · ${esc(r.sumber)}</div>
              </td>
              <td class="b">${esc(r.salesNama)}</td>
              <td>
                <div class="b">${esc(r.customerNama)}</div>
                <div class="sub">${esc(r.customerWilayah)}</div>
              </td>
              <td class="c b">${esc(KATEGORI_LABEL[r.kategori])}</td>
              <td>
                <div class="mono">${esc(r.checkinAtLabel ?? "-")}</div>
                <div class="sub mono">${esc(gpsText)}</div>
              </td>
              <td>
                <div>${esc(detailRingkas)}</div>
                ${r.alasanBatal ? `<div class="sub"><b>Alasan Batal:</b> ${esc(r.alasanBatal)}</div>` : ""}
                ${r.keteranganHasil ? `<div class="sub">${esc(r.keteranganHasil)}</div>` : ""}
              </td>
              <td class="c b">${esc(STATUS_KUNJUNGAN_LABEL[r.status] ?? r.status)}</td>
            </tr>`;
        })
        .join("");

      const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Kunjungan Sales</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #0f172a; padding: 12px 16px; line-height: 1.4; }
  .b { font-weight: 700; }
  .c { text-align: center; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 600; }
  .sub { font-size: 10.5px; color: #334155; margin-top: 2.5px; line-height: 1.35; }
  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 12px; }
  .kop-kiri { display: flex; align-items: center; gap: 10px; }
  .kop-logo { width: 46px; height: 46px; object-fit: contain; }
  .kop h1 { font-size: 17px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 17px; letter-spacing: 0.6px; }
  table { width: 100%; border-collapse: collapse; border: 1.5px solid #94a3b8; }
  th, td { border: 1px solid #94a3b8; padding: 6px 7px; vertical-align: top; }
  thead th { background: #0f172a; color: #fff; font-size: 10.5px; text-transform: uppercase; text-align: center; }
  tbody tr:nth-child(even) { background: #f8fafc; }
  @media print { body { padding: 1px 2px; } }
</style>
</head>
<body>
  <div class="kop">
    <div class="kop-kiri">
      ${logo ? `<img src="${logo}" class="kop-logo" alt="Logo" />` : ""}
      <div>
        <h1>${esc(PERUSAHAAN.nama)}</h1>
        <div class="sub">${esc(PERUSAHAAN.alamat)}</div>
      </div>
    </div>
    <div class="doc-title">
      <h2>LAPORAN KUNJUNGAN &amp; AKTIVITAS SALES</h2>
      <div class="sub">Dicetak: ${formatTanggalID(new Date())} · Total: ${rows.length} kunjungan</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:3%">No</th>
        <th style="width:12%">Nomor &amp; Jadwal</th>
        <th style="width:11%">Sales</th>
        <th style="width:16%">Customer</th>
        <th style="width:9%">Kategori</th>
        <th style="width:14%">Check-In &amp; GPS</th>
        <th>Detail &amp; Keterangan</th>
        <th style="width:11%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows || `<tr><td colspan="8" class="c">Tidak ada data kunjungan sales.</td></tr>`}
    </tbody>
  </table>
</body>
</html>`;
      return { html, filename: dynamicFilename };
    },
  });
}
