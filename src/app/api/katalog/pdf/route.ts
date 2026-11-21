import { requireAdmin } from "@/lib/auth-guard";
import { escapeHtml as esc, htmlToPdf } from "@/lib/pdf";
import {
  formatRupiah,
  formatTanggalID,
  todayDateWIB,
  toMoney,
} from "@/lib/utils/date";
import { getKatalogHargaItems } from "@/modules/penawaran/queries";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export const dynamic = "force-dynamic";

// =====================================================================
//  API ROUTE: CETAK PDF KATALOG HARGA (DUAL PRICING PRICE LIST)
//  Endpoint : GET /api/katalog/pdf?margin=10&ppn=11
//  Proteksi : Khusus SUPER_ADMIN (Owner)
//  Catatan  :
//   - Hanya menarik BahanMurni & ProdukMixing yang isActive === true
//   - Menampilkan 2 kolom harga pembanding:
//     1. Harga Jual (Excl. PPN)
//     2. Harga Jual (Incl. PPN {X}%)
//   - Kolom HPP Asli sengaja TIDAK dicetak agar dokumen aman untuk customer.
// =====================================================================

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  const sp = new URL(req.url).searchParams;
  const rawMargin = Number(sp.get("margin") ?? 10);
  const globalMargin =
    Number.isFinite(rawMargin) && rawMargin >= 0 ? rawMargin : 10;

  const rawPpn = sp.get("ppn");
  const parsedPpn = rawPpn !== null ? Number(rawPpn) : 11;
  const ppnPersen =
    Number.isFinite(parsedPpn) && parsedPpn >= 0 ? parsedPpn : 11;

  const items = await getKatalogHargaItems();
  const tanggalCetak = formatTanggalID(todayDateWIB());

  const rowsHtml = items
    .map((item, idx) => {
      const hargaExclPpn = toMoney(item.hppAsli * (1 + globalMargin / 100));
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
<title>Katalog Harga PT Dhiar Lestari Pradana</title>
<style>
  @page {
    size: A4 portrait;
    margin: 12mm;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    font-size: 11px;
    color: #1e293b;
    line-height: 1.45;
  }
  .b { font-weight: 700; }
  .c { text-align: center; }
  .r { text-align: right; }
  .mono { font-family: 'Courier New', monospace; }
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
    font-size: 16px;
    font-weight: 800;
    color: #0f172a;
    text-transform: uppercase;
  }
  .kop .alamat {
    font-size: 9.5px;
    color: #475569;
    margin-top: 4px;
    max-width: 360px;
  }
  .doc-title {
    text-align: right;
  }
  .doc-title h2 {
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 1px;
    color: #0f172a;
  }
  .doc-title .sub {
    font-size: 9.5px;
    color: #475569;
    margin-top: 3px;
  }

  table.katalog {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8px;
  }
  table.katalog th,
  table.katalog td {
    border: 1px solid #cbd5e1;
    padding: 6.5px 8px;
  }
  table.katalog th {
    background: #0f172a;
    color: #ffffff;
    font-size: 9.5px;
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
    padding: 8px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #f8fafc;
    font-size: 9.5px;
    color: #334155;
  }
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
      <div class="sub">Tanggal: ${esc(tanggalCetak)}</div>
      <div class="sub b">Perbandingan Harga Excl. PPN &amp; Incl. PPN ${esc(String(ppnPersen))}%</div>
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
        <th style="width: 145px;">Harga Jual (Incl. PPN ${esc(String(ppnPersen))}%)</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="footer-note">
    <strong>Keterangan:</strong>
    Tabel di atas menampilkan perbandingan harga jual sebelum pajak (<strong>Excl. PPN</strong>) dan setelah pajak (<strong>Incl. PPN ${esc(String(ppnPersen))}%</strong>).
    Harga dapat berubah sewaktu-waktu mengikuti fluktuasi bahan baku. Untuk pemesanan volume besar atau spesifikasi khusus, silakan hubungi tim sales PT Dhiar Lestari Pradana.
  </div>

</body>
</html>`;

  try {
    const pdfBytes = await htmlToPdf(html, { landscape: false });
    return new Response(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Katalog-Harga-DLP.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[pdf-katalog] Gagal merender PDF katalog:", e);
    return new Response("Gagal merender PDF Katalog Harga.", { status: 500 });
  }
}
