import { escapeHtml as esc } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import type { ManifestRowDTO } from "../queries";
import { PERUSAHAAN } from "./template";

export function renderManifestHtml(data: ManifestRowDTO[]): string {
  const grandTotal = data.reduce((s, r) => s + r.totalUang, 0);
  const printDate = formatTanggalID(new Date());

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Manifest Keberangkatan Aktif</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #111; padding: 24px 28px; }
    .b { font-weight: bold; } .xs { font-size: 9px; } .muted { color: #666; }
    .mono { font-family: 'Courier New', monospace; font-size: 10.5px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

    .kop { display: flex; justify-content: space-between; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 20px; }
    .kop h1 { font-size: 14px; }
    .kop .sub { font-size: 9px; color: #444; margin-top: 3px; line-height: 1.5; }
    .doc-title { text-align: right; }
    .doc-title h2 { font-size: 14px; letter-spacing: 1px; }
    .periode { font-size: 10px; margin-top: 3px; }

    table.trip { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    table.trip th, table.trip td { border: 1px solid #444; padding: 5px 6px; vertical-align: top; }
    table.trip th { background: #efefef; font-size: 9px; letter-spacing: 0.3px; text-align: left; }
    table.trip tr { page-break-inside: avoid; }
    table.trip thead { display: table-header-group; }
    table.trip tfoot { display: table-row-group; }
    tfoot td { background: #efefef; font-weight: bold; text-align: right; }

    .ttd { display: flex; justify-content: space-between; margin-top: 26px; page-break-inside: avoid; }
    .ttd-box { width: 200px; text-align: center; font-size: 10px; }
    .ttd-box .garis { margin-top: 56px; border-top: 1px solid #111; padding-top: 4px; }
    .footer { margin-top: 16px; font-size: 8.5px; color: #777; border-top: 1px solid #ccc; padding-top: 5px; }
  </style>
</head>
<body>
  <div class="kop">
    <div>
      <h1>${esc(PERUSAHAAN.nama)}</h1>
      <div class="sub">${esc(PERUSAHAAN.alamat)}<br/>Logistik &amp; Distribusi — Laporan Kasbon Berjalan</div>
    </div>
    <div class="doc-title">
      <h2>MANIFEST KEBERANGKATAN AKTIF</h2>
      <div class="periode">Status: <b>DITUGASKAN &amp; BERJALAN</b></div>
      <div class="periode">Dicetak: ${esc(printDate)}</div>
    </div>
  </div>

  <table class="trip">
    <thead>
      <tr>
        <th style="width:120px">Driver &amp; Armada</th>
        <th style="width:105px">No. Surat Jalan</th>
        <th style="width:145px">Tujuan Customer</th>
        <th style="width:85px; text-align: right;">Uang Jalan</th>
        <th style="width:85px; text-align: right;">Uang Satpam</th>
        <th style="width:85px; text-align: right;">Uang Gudang</th>
        <th style="width:95px; text-align: right;">Total Kas</th>
      </tr>
    </thead>
    <tbody>
      ${
        data.length === 0
          ? `<tr><td colspan="7" style="text-align:center;padding:14px" class="muted">Tidak ada armada yang sedang berjalan (Status Ditugaskan / Berjalan kosong).</td></tr>`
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

  <div class="ttd">
    <div class="ttd-box">
      <div>Disiapkan oleh (Admin),</div>
      <div class="garis b">&nbsp;</div>
    </div>
  </div>

  <div class="footer">
    Catatan: Manifest ini menampilkan Surat Jalan berstatus "DITUGASKAN" dan "BERJALAN" yang kasbonnya sedang menggantung. · Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}
