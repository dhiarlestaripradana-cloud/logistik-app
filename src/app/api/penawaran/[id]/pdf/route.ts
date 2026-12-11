import { prisma } from "@/lib/db";
import { requireAdmin, verifyActiveSession } from "@/lib/auth-guard";
import {
  buildFilterPdfFilename,
  escapeHtml as esc,
  getLogoDataUri,
  htmlToPdf,
} from "@/lib/pdf";
import {
  formatDateInputWIB,
  formatRupiah,
  formatTanggalID,
  toMoney,
} from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export const dynamic = "force-dynamic";

// =====================================================================
//  API ROUTE: CETAK PDF SURAT PENAWARAN HARGA (B2B OBFUSCATED)
//  Endpoint : GET /api/penawaran/[id]/pdf
//  Proteksi : SUPER_ADMIN, ADMIN berizin penawaran, atau SALES aktif
//             (khusus SPH customer, terisolasi dari HPP/margin).
// =====================================================================

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const sp = new URL(req.url).searchParams;
  const isHtmlPreview = sp.get("format") === "html";
  const isDownload = sp.get("download") === "1";

  let authorized = false;
  let salesUserId: string | null = null;
  try {
    await requireAdmin("penawaran");
    authorized = true;
  } catch {
    const salesSession = await verifyActiveSession(["SALES"]);
    if (salesSession) {
      authorized = true;
      salesUserId = salesSession.user.id;
    }
  }
  if (!authorized) {
    return new Response("Tidak berwenang.", { status: 401 });
  }

  if (salesUserId) {
    const milikSales = await prisma.kunjunganSales.findFirst({
      where: { penawaranId: id, salesId: salesUserId },
      select: { id: true },
    });
    if (!milikSales) {
      return new Response(
        "Akses ditolak: Surat Penawaran ini tidak tertaut pada jadwal kunjungan Anda.",
        { status: 403 }
      );
    }
  }

  const penawaran = await prisma.suratPenawaran.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          produk: true,
          bahanMurni: true,
        },
      },
    },
  });

  if (!penawaran) {
    return new Response("Surat Penawaran tidak ditemukan.", { status: 404 });
  }

  const rawAliases = await prisma.$queryRaw<
    { id: string; nama_alias: string | null }[]
  >`SELECT id, nama_alias FROM penawaran_item WHERE penawaran_id = ${id}`;
  const aliasMap = new Map(rawAliases.map((a) => [a.id, a.nama_alias]));

  const pajakPersen = Number(penawaran.pajakPersen) || 0;
  // Berlaku seragam untuk Super Admin maupun Admin Penawaran:
  // Jika Include PPN (pajakPersen > 0), seluruh harga item & total langsung tampil
  // dalam nominal Include PPN tanpa baris Subtotal (Exclude PPN).
  const mergePpnToRows = pajakPersen > 0;
  const ppnMultiplier = mergePpnToRows ? 1 + pajakPersen / 100 : 1;

  const rows = penawaran.items.map((item, idx) => {
    const namaAsli =
      item.produk?.namaProduk ?? item.bahanMurni?.nama ?? "Item Tanpa Nama";
    const aliasValue = item.namaAlias ?? aliasMap.get(item.id) ?? null;
    const namaBarang =
      aliasValue && aliasValue.trim() !== ""
        ? aliasValue.trim()
        : namaAsli;
    const satuan =
      item.produk?.satuanTarget ?? item.bahanMurni?.satuan ?? "Satuan";

    const qty = Number(item.qty) || 0;
    const totalHargaBaris = toMoney(Number(item.hargaJualFinal) * ppnMultiplier);
    // Harga satuan melebur: (HPP + Markup + Ongkir Cabang + Kemasan + CRN) [+ PPN jika Include PPN] / qty
    const hargaSatuan = qty > 0 ? toMoney(totalHargaBaris / qty) : 0;

    return {
      no: idx + 1,
      namaBarang,
      satuan,
      qty,
      hargaSatuan,
      totalHargaBaris,
    };
  });

  const grandTotal = toMoney(
    rows.reduce((sum, r) => sum + r.totalHargaBaris, 0)
  );

  const barisTabelHtml = rows
    .map(
      (r) => `
      <tr>
        <td class="c">${r.no}</td>
        <td>
          <div class="nama-barang">${esc(r.namaBarang)}</div>
        </td>
        <td class="c num">${r.qty.toLocaleString("id-ID")} ${esc(r.satuan)}</td>
        <td class="r num">${formatRupiah(r.hargaSatuan)}</td>
        <td class="r num b">${formatRupiah(r.totalHargaBaris)}</td>
      </tr>`
    )
    .join("");

  const logoDataUri = getLogoDataUri();
  const tanggalIso = formatDateInputWIB(penawaran.tanggal);
  const safeFilename = buildFilterPdfFilename(
    "Surat-Penawaran",
    [penawaran.nomorSurat, penawaran.namaCustomer],
    { dari: tanggalIso, sampai: tanggalIso }
  );
  const titleWithoutExt = safeFilename.replace(/\.pdf$/i, "");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${esc(titleWithoutExt)}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 10mm;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
    font-size: 11px;
    color: #1e293b;
    line-height: 1.45;
    padding: 8px 12px;
    min-height: 264mm;
    display: flex;
    flex-direction: column;
  }
  .b { font-weight: 700; }
  .c { text-align: center; }
  .r { text-align: right; }
  .num { font-variant-numeric: tabular-nums; }

  /* ---- KOP SURAT CORPORATE B2B ---- */
  .kop {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 3px double #0f172a;
    padding-bottom: 12px;
    margin-bottom: 16px;
  }
  .kop-kiri {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .kop-logo {
    width: 54px;
    height: 54px;
    object-fit: contain;
    flex-shrink: 0;
  }
  .kop-kiri h1 {
    font-size: 16px;
    font-weight: 800;
    letter-spacing: 0.6px;
    color: #0f172a;
    text-transform: uppercase;
  }
  .kop-kiri .alamat {
    font-size: 9.5px;
    color: #475569;
    margin-top: 4px;
    max-width: 340px;
    line-height: 1.4;
  }
  .kop-kanan {
    text-align: right;
  }
  .kop-kanan h2 {
    font-size: 16px;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #0f172a;
  }
  .kop-kanan .nomor {
    font-family: 'Courier New', monospace;
    font-size: 12px;
    font-weight: 700;
    color: #1e293b;
    margin-top: 4px;
  }
  .badge-status {
    display: inline-block;
    margin-top: 6px;
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.8px;
    border: 1px solid #0f172a;
    background: ${penawaran.status === "DEAL" ? "#dcfce7" : "#fef9c3"};
    color: #0f172a;
  }

  /* ---- METADATA CUSTOMER & TANGGAL ---- */
  .meta-box {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 10px 14px;
    margin-bottom: 14px;
  }
  .meta-col table {
    border-collapse: collapse;
  }
  .meta-col td {
    padding: 2px 0;
    vertical-align: top;
    font-size: 10.5px;
  }
  .meta-col td.lbl {
    color: #64748b;
    width: 115px;
  }
  .meta-col td.sep {
    width: 12px;
    color: #64748b;
  }

  .intro {
    margin-bottom: 10px;
    font-size: 10.5px;
    color: #334155;
  }

  /* ---- TABEL RINCIAN BARANG ---- */
  table.items {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
    border: 1.5px solid #cbd5e1;
  }
  table.items th,
  table.items td {
    border: 1px solid #cbd5e1;
    padding: 7px 8px;
    vertical-align: middle;
  }
  table.items th {
    background: #0f172a;
    color: #ffffff;
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  table.items tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  table.items tr {
    page-break-inside: avoid;
  }
  .nama-barang {
    font-weight: 700;
    font-size: 11px;
    color: #0f172a;
  }

  /* ---- FOOTER AREA: CATATAN KIRI & SUMMARY KANAN ---- */
  .bottom-grid {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    margin-top: 14px;
    page-break-inside: avoid;
  }
  .catatan-box {
    flex: 1;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 9px 12px;
    background: #ffffff;
    font-size: 10px;
  }
  .catatan-box .judul {
    font-weight: 700;
    font-size: 9.5px;
    text-transform: uppercase;
    color: #475569;
    margin-bottom: 4px;
  }
  .summary-box {
    width: 280px;
    border: 1.5px solid #0f172a;
    border-radius: 6px;
    overflow: hidden;
  }
  .summary-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10.5px;
  }
  .summary-table td {
    padding: 6px 10px;
  }
  .summary-table tr.sub-row td {
    border-bottom: 1px solid #e2e8f0;
  }
  .summary-table tr.grand-row {
    background: #0f172a;
    color: #ffffff;
    font-size: 12px;
    font-weight: 700;
  }

  /* ---- TANDA TANGAN & FOOTER BAWAH ---- */
  .bottom-anchor {
    margin-top: auto;
    padding-top: 28px;
    page-break-inside: avoid;
  }
  .ttd-wrap {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 18px;
    page-break-inside: avoid;
  }
  .ttd-box {
    flex: 1;
    max-width: 205px;
    text-align: center;
    font-size: 10.5px;
  }
  .ttd-space {
    height: 60px;
  }
  .ttd-line {
    border-top: 1px solid #0f172a;
    padding-top: 4px;
    font-weight: 700;
  }

  .doc-footer {
    margin-top: 18px;
    border-top: 1px solid #cbd5e1;
    padding-top: 6px;
    font-size: 8.5px;
    color: #64748b;
    display: flex;
    justify-content: space-between;
  }
</style>
</head>
<body>

  <!-- KOP SURAT -->
  <div class="kop">
    <div class="kop-kiri">
      ${logoDataUri ? `<img src="${logoDataUri}" alt="Logo PT Dhiar Lestari Pradana" class="kop-logo" />` : ""}
      <div>
        <h1>PT DHIAR LESTARI PRADANA</h1>
        <div class="alamat">${esc(PERUSAHAAN.alamat)}</div>
      </div>
    </div>
    <div class="kop-kanan">
      <h2>SURAT PENAWARAN</h2>
      <div class="nomor">${esc(penawaran.nomorSurat)}</div>
    </div>
  </div>

  <!-- INFO CUSTOMER & TANGGAL -->
  <div class="meta-box">
    <div class="meta-col">
      <table>
        <tr>
          <td class="lbl">Kepada Yth.</td>
          <td class="sep">:</td>
          <td class="b">${esc(penawaran.namaCustomer)}</td>
        </tr>
        ${
          penawaran.picCustomer
            ? `<tr>
          <td class="lbl">PIC</td>
          <td class="sep">:</td>
          <td>${esc(penawaran.picCustomer)}</td>
        </tr>`
            : ""
        }
        <tr>
          <td class="lbl">Perihal</td>
          <td class="sep">:</td>
          <td>Penawaran Harga</td>
        </tr>
      </table>
    </div>
    <div class="meta-col">
      <table>
        <tr>
          <td class="lbl">Tanggal Penawaran</td>
          <td class="sep">:</td>
          <td class="b">${esc(formatTanggalID(penawaran.tanggal))}</td>
        </tr>
        ${
          penawaran.namaSales
            ? `<tr>
          <td class="lbl">Sales</td>
          <td class="sep">:</td>
          <td>${esc(penawaran.namaSales)}</td>
        </tr>`
            : ""
        }
        <tr>
          <td class="lbl">Jumlah Item</td>
          <td class="sep">:</td>
          <td>${rows.length} Jenis Barang</td>
        </tr>
      </table>
    </div>
  </div>

  <p class="intro">
    Dengan hormat, bersama surat ini kami dari <strong>PT DHIAR LESTARI PRADANA</strong> mengajukan penawaran harga terbaik dengan rincian sebagai berikut:
  </p>

  <!-- TABEL RINCIAN BARANG -->
  <table class="items">
    <thead>
      <tr>
        <th style="width: 34px;">No</th>
        <th>Nama Barang</th>
        <th style="width: 100px;">Kuantitas</th>
        <th style="width: 135px;">Harga Satuan</th>
        <th style="width: 145px;">Total Harga</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabelHtml}
    </tbody>
  </table>

  <!-- CATATAN & RINGKASAN TOTAL -->
  <div class="bottom-grid">
    <div class="catatan-box">
      <div class="judul">Catatan &amp; Ketentuan Penawaran:</div>
      <div>
        ${
          penawaran.catatan
            ? esc(penawaran.catatan).replaceAll("\n", "<br/>")
            : "Harga berlaku sesuai kesepakatan pada surat penawaran ini."
        }
      </div>
    </div>

    <div class="summary-box">
      <table class="summary-table">
        <tr class="grand-row">
          <td>GRAND TOTAL</td>
          <td class="r num">${formatRupiah(grandTotal)}</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- TANDA TANGAN & FOOTER DI PALING BAWAH -->
  <div class="bottom-anchor">
    <div class="ttd-wrap">
      <div class="ttd-box">
        <div>${penawaran.namaSales && penawaran.namaSales.trim() !== "" ? "Disetujui Oleh (Customer)," : "Disetujui Oleh,"}</div>
        <div class="ttd-space"></div>
        <div class="ttd-line">${esc(penawaran.picCustomer || penawaran.namaCustomer)}</div>
      </div>
      <div class="ttd-box">
        <div>Mengetahui,</div>
        <div class="ttd-space"></div>
        <div class="ttd-line">Karti/Yartini</div>
      </div>
      ${
        penawaran.namaSales && penawaran.namaSales.trim() !== ""
          ? `<div class="ttd-box">
        <div>Hormat Kami,</div>
        <div class="ttd-space"></div>
        <div class="ttd-line">${esc(penawaran.namaSales)}</div>
      </div>`
          : ""
      }
    </div>

    <div class="doc-footer">
      <span>PT DHIAR LESTARI PRADANA &mdash; Dokumen Resmi</span>
      <span>No. Dokumen: ${esc(penawaran.nomorSurat)}</span>
    </div>
  </div>

</body>
</html>`;

  if (isHtmlPreview) {
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Sph-Filename": encodeURIComponent(safeFilename),
      },
    });
  }

  try {
    const pdfBytes = await htmlToPdf(html, { landscape: false });

    return new Response(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${safeFilename}"; filename*=UTF-8''${encodeURIComponent(
          safeFilename
        )}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[pdf-penawaran] Gagal merender PDF:", e);
    return new Response("Gagal merender PDF Surat Penawaran.", { status: 500 });
  }
}
