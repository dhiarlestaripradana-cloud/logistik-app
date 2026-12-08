import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import type { ManifestRowDTO, ManifestSjEksternalDTO } from "../queries";
import { PERUSAHAAN } from "./template";

export function renderManifestHtml(
  data: ManifestRowDTO[],
  sjEksternal: ManifestSjEksternalDTO[] = []
): string {
  const logoDataUri = getLogoDataUri();
  const grandTotal = data.reduce((s, r) => s + r.totalUang, 0);
  const printDate = formatTanggalID(new Date());

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Manifest Keberangkatan Aktif</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
    .b { font-weight: bold; } .c { text-align: center; } .xs { font-size: 11px; } .muted { color: #334155; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-size: 12px; font-weight: 600; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

    .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 18px; }
    .kop-kiri { display: flex; align-items: center; gap: 12px; }
    .kop-logo { width: 48px; height: 48px; object-fit: contain; flex-shrink: 0; }
    .kop h1 { font-size: 17px; }
    .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.5; max-width: 460px; }
    .doc-title { text-align: right; }
    .doc-title h2 { font-size: 17px; letter-spacing: 1px; }
    .periode { font-size: 11.5px; margin-top: 3px; }

    .sec-title { font-size: 13px; font-weight: bold; letter-spacing: 0.4px; margin: 16px 0 7px; color: #0f172a; text-transform: uppercase; display: flex; justify-content: space-between; align-items: baseline; }
    .sec-title .count { font-size: 11px; font-weight: bold; color: #334155; text-transform: none; }

    table.trip { width: 100%; border-collapse: collapse; margin-bottom: 16px; border: 1.5px solid #444; }
    table.trip th, table.trip td { border: 1px solid #444; padding: 7px 8px; vertical-align: top; }
    table.trip th { background: #efefef; font-size: 11px; letter-spacing: 0.3px; text-align: left; }
    table.trip tr { page-break-inside: avoid; }
    table.trip thead { display: table-header-group; }
    table.trip tfoot { display: table-row-group; }
    tfoot td { background: #efefef; font-weight: bold; text-align: right; font-size: 13px; }

    .ttd { display: flex; justify-content: space-between; margin-top: 26px; page-break-inside: avoid; }
    .ttd-box { width: 210px; text-align: center; font-size: 11.5px; }
    .ttd-box .garis { margin-top: 56px; border-top: 1px solid #111; padding-top: 5px; }
    .footer { margin-top: 16px; font-size: 10.5px; color: #475569; border-top: 1px solid #ccc; padding-top: 6px; }
    @media print { body { padding: 1px 2px; } }
  </style>
</head>
<body>
  <div class="kop">
    <div class="kop-kiri">
      ${logoDataUri ? `<img src="${logoDataUri}" alt="Logo" class="kop-logo" />` : ""}
      <div>
        <h1>${esc(PERUSAHAAN.nama)}</h1>
        <div class="sub">${esc(PERUSAHAAN.alamat)}<br/>Logistik &amp; Distribusi — Manifest Pengiriman Aktif</div>
      </div>
    </div>
    <div class="doc-title">
      <h2>MANIFEST KEBERANGKATAN AKTIF</h2>
      <div class="periode">Internal: <b>DITUGASKAN / BERJALAN</b> · Eksternal: <b>DIBAWA</b></div>
      <div class="periode">Dicetak: ${esc(printDate)}</div>
    </div>
  </div>

  <div class="sec-title">
    <span>I. Surat Jalan Internal (Armada Kantor)</span>
    <span class="count">${data.length} perjalanan aktif</span>
  </div>
  <table class="trip">
    <thead>
      <tr>
        <th style="width:120px">Driver &amp; Armada</th>
        <th style="width:105px">No. Surat Jalan</th>
        <th style="width:145px">Tujuan Pengiriman</th>
        <th style="width:85px; text-align: right;">Uang Jalan</th>
        <th style="width:85px; text-align: right;">Uang Satpam</th>
        <th style="width:85px; text-align: right;">Uang Gudang</th>
        <th style="width:95px; text-align: right;">Total Kas</th>
      </tr>
    </thead>
    <tbody>
      ${
        data.length === 0
          ? `<tr><td colspan="7" style="text-align:center;padding:14px" class="muted">Tidak ada armada internal yang sedang berjalan (Status Ditugaskan / Berjalan kosong).</td></tr>`
          : data
              .map(
                (row) => `
        <tr>
          <td>
            <span class="b">${esc(row.driver)}</span><br/>
            <span class="xs muted">${esc(row.kendaraan)}</span>
          </td>
          <td class="mono b">${esc(row.nomorSj)}</td>
          <td>${esc(row.tujuan)}</td>
          <td class="num">${formatRupiah(row.uangJalan)}</td>
          <td class="num">${formatRupiah(row.uangSatpam)}</td>
          <td class="num">${formatRupiah(row.uangGudang)}</td>
          <td class="num b">${formatRupiah(row.totalUang)}</td>
        </tr>
      `
              )
              .join("")
      }
    </tbody>
    <tfoot>
      <tr>
        <td colspan="6" class="num">GRAND TOTAL KAS KELUAR :</td>
        <td class="num">${formatRupiah(grandTotal)}</td>
      </tr>
    </tfoot>
  </table>

  <div class="sec-title">
    <span>II. Surat Jalan Eksternal (Status: Dibawa)</span>
    <span class="count">${sjEksternal.length} dokumen dibawa</span>
  </div>
  <table class="trip">
    <thead>
      <tr>
        <th style="width:34px; text-align: center;">No</th>
        <th style="width:145px">No. Surat Jalan</th>
        <th style="width:220px">Pengirim</th>
        <th>Tujuan</th>
      </tr>
    </thead>
    <tbody>
      ${
        sjEksternal.length === 0
          ? `<tr><td colspan="4" style="text-align:center;padding:14px" class="muted">Tidak ada Surat Jalan Eksternal yang sedang dibawa.</td></tr>`
          : sjEksternal
              .map(
                (eks, idx) => `
        <tr>
          <td class="c">${idx + 1}</td>
          <td>
            <span class="mono b">${esc(eks.nomorSj)}</span><br/>
            <span class="xs muted">${esc(eks.tanggal)}</span>
          </td>
          <td>
            <span class="b">${esc(eks.namaPengirim)}</span><br/>
            <span class="xs muted">${esc(eks.kategoriLabel)}</span>
          </td>
          <td>${esc(eks.tujuan)}</td>
        </tr>
      `
              )
              .join("")
      }
    </tbody>
  </table>

  <div class="ttd">
    <div class="ttd-box">
      <div>Disiapkan oleh (Admin),</div>
      <div class="garis b">&nbsp;</div>
    </div>
  </div>

  <div class="footer">
    Catatan: Manifest ini menampilkan Surat Jalan Internal berstatus "DITUGASKAN / BERJALAN" serta Surat Jalan Eksternal berstatus "DIBAWA" (dokumen berstatus DIKEMBALIKAN otomatis tidak ditampilkan). · Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}
