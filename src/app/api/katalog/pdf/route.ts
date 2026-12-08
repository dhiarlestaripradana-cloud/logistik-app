import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth-guard";
import {
  buildFilterPdfFilename,
  escapeHtml as esc,
  htmlToPdf,
} from "@/lib/pdf";
import {
  formatDateInputWIB,
  formatRupiah,
  formatTanggalID,
  todayDateWIB,
  toMoney,
} from "@/lib/utils/date";
import {
  getKatalogHargaItems,
  getPengaturanKatalog,
} from "@/modules/penawaran/queries";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export const dynamic = "force-dynamic";

// =====================================================================
//  API ROUTE: CETAK PDF KATALOG HARGA (DUAL PRICING PRICE LIST)
//  Endpoint : GET /api/katalog/pdf?cabangId=...&margin=10&ppn=11&ongkir=750
//  Keamanan :
//   - SUPER_ADMIN dapat menyimulasikan margin, ppn, & ongkir via query param.
//   - Admin non-SuperAdmin DIKUNCI ke pengaturan resmi DB + ongkir cabang DB
//     (parameter URL margin/ppn/ongkir diabaikan, dan angka % PPN disembunyikan).
//   - Kolom HPP Asli & detail ongkir TIDAK PERNAH dicetak agar aman untuk customer.
// =====================================================================

export async function GET(req: Request) {
  let ctx;
  try {
    ({ ctx } = await requireAdmin("katalog_harga"));
  } catch {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const requestedCabangId = ctx.cabangId ?? sp.get("cabangId")?.trim() ?? null;

  const [config, items, cabangRow] = await Promise.all([
    getPengaturanKatalog(),
    getKatalogHargaItems(),
    requestedCabangId
      ? prisma.cabang.findUnique({
          where: { id: requestedCabangId },
          select: { id: true, kode: true, nama: true, tambahanOngkirPerSatuan: true },
        })
      : prisma.cabang.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: { id: true, kode: true, nama: true, tambahanOngkirPerSatuan: true },
        }),
  ]);

  let globalMargin = Math.max(0, config.globalMarginPersen);
  let ppnPersen = Math.max(0, config.ppnPersen);
  let ongkirPerSatuan = toMoney(
    Math.max(0, Number(cabangRow?.tambahanOngkirPerSatuan ?? 0))
  );

  if (ctx.isSuperAdmin) {
    const rawMargin = sp.get("margin");
    if (rawMargin !== null) {
      const parsedMargin = Number(rawMargin);
      if (Number.isFinite(parsedMargin) && parsedMargin >= 0) {
        globalMargin = parsedMargin;
      }
    }
    const rawPpn = sp.get("ppn");
    if (rawPpn !== null) {
      const parsedPpn = Number(rawPpn);
      if (Number.isFinite(parsedPpn) && parsedPpn >= 0) {
        ppnPersen = parsedPpn;
      }
    }
    const rawOngkir = sp.get("ongkir");
    if (rawOngkir !== null) {
      const parsedOngkir = Number(rawOngkir);
      if (Number.isFinite(parsedOngkir) && parsedOngkir >= 0) {
        ongkirPerSatuan = toMoney(parsedOngkir);
      }
    }
  }

  const inclLabel = ctx.isSuperAdmin
    ? `Incl. PPN ${esc(String(ppnPersen))}%`
    : "Incl. PPN";
  const wilayahNama = cabangRow?.nama ?? "Bekasi";
  const tglHariIni = todayDateWIB();
  const tanggalCetak = formatTanggalID(tglHariIni);
  const tanggalIso = formatDateInputWIB(tglHariIni);
  const dynamicFilename = buildFilterPdfFilename(
    "Katalog-Harga",
    [`Cabang-${wilayahNama}`],
    { dari: tanggalIso, sampai: tanggalIso }
  );
  const titleWithoutExt = dynamicFilename.replace(/\.pdf$/i, "");

  const rowsHtml = items
    .map((item, idx) => {
      const hargaExclPpn = toMoney(
        item.hppAsli * (1 + globalMargin / 100) + ongkirPerSatuan
      );
      const hargaInclPpn = toMoney(hargaExclPpn * (1 + ppnPersen / 100));

      return `
      <tr>
        <td class="c">${idx + 1}</td>
        <td class="c mono b">${esc(item.kode)}</td>
        <td class="b">${esc(item.nama)}</td>
        <td class="c">${esc(item.satuan)}</td>
        <td class="r num b">${formatRupiah(hargaExclPpn)}</td>
        <td class="r num b incl">${formatRupiah(hargaInclPpn)}</td>
      </tr>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${esc(titleWithoutExt)}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 12mm;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    font-size: 12.5px;
    color: #0f172a;
    line-height: 1.45;
  }
  .b { font-weight: 700; }
  .c { text-align: center; }
  .r { text-align: right; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 600; }
  .num { font-variant-numeric: tabular-nums; }
  .incl { color: #047857; }

  .kop {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 3px double #0f172a;
    padding-bottom: 10px;
    margin-bottom: 14px;
  }
  .kop h1 {
    font-size: 18px;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
  }
  .kop .alamat {
    font-size: 11px;
    color: #334155;
    margin-top: 4px;
    max-width: 370px;
  }
  .doc-title {
    text-align: right;
  }
  .doc-title h2 {
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 1px;
    color: #0f172a;
  }
  .doc-title .sub {
    font-size: 11px;
    color: #334155;
    margin-top: 3px;
  }

  table.katalog {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8px;
    border: 1.5px solid #94a3b8;
  }
  table.katalog th,
  table.katalog td {
    border: 1px solid #94a3b8;
    padding: 7.5px 9px;
  }
  table.katalog th {
    background: #0f172a;
    color: #ffffff;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.4px;
  }
  table.katalog tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  table.katalog tr {
    page-break-inside: avoid;
  }

  .footer-note {
    margin-top: 14px;
    padding: 9px 13px;
    border: 1px solid #94a3b8;
    border-radius: 6px;
    background: #f8fafc;
    font-size: 11px;
    color: #1e293b;
  }
  @media print { body { padding: 1px 2px; } }
</style>
</head>
<body>

  <div class="kop">
    <div>
      <h1>PT DHIAR LESTARI PRADANA</h1>
      <div class="alamat">${esc(PERUSAHAAN.alamat)}</div>
    </div>
    <div class="doc-title">
      <h2>DAFTAR HARGA PRODUK (PRICE LIST)</h2>
      <div class="sub">Wilayah: <strong>${esc(wilayahNama)}</strong> · Tanggal: ${esc(tanggalCetak)}</div>
      <div class="sub b">Perbandingan Harga Excl. PPN &amp; ${inclLabel}</div>
    </div>
  </div>

  <table class="katalog">
    <thead>
      <tr>
        <th style="width: 32px;">No</th>
        <th style="width: 95px;">Kode Barang</th>
        <th>Nama Barang</th>
        <th style="width: 70px;">Satuan</th>
        <th style="width: 135px;">Harga Jual (Excl. PPN)</th>
        <th style="width: 145px;">Harga Jual (${inclLabel})</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer-note">
    <strong>Keterangan:</strong>
    Tabel di atas menampilkan perbandingan harga jual sebelum pajak (<strong>Excl. PPN</strong>) dan setelah pajak (<strong>${inclLabel}</strong>).
    Harga dapat berubah sewaktu-waktu mengikuti fluktuasi bahan baku. Untuk pemesanan volume besar atau spesifikasi khusus, silakan hubungi tim sales PT Dhiar Lestari Pradana.
  </div>

</body>
</html>`;

  try {
    const pdfBytes = await htmlToPdf(html, { landscape: false });
    return new Response(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${dynamicFilename}"; filename*=UTF-8''${encodeURIComponent(
          dynamicFilename
        )}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[pdf-katalog] Gagal merender PDF katalog:", e);
    return new Response("Gagal merender PDF Katalog Harga.", { status: 500 });
  }
}
