import type { SupplierMasterDTO } from "../queries";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export function renderLaporanSupplierHtml(
  suppliers: SupplierMasterDTO[]
): string {
  const logoDataUri = getLogoDataUri();

  const barisTabel = suppliers
    .map((s, i) => {
      const rincianBarangHtml =
        s.barangList.length === 0
          ? `<span class="sub-cell">Belum ada bahan murni tertaut</span>`
          : `<div class="barang-list">${s.barangList
              .map(
                (b) =>
                  `<div class="barang-item">
                    <span><b>${esc(b.kodeBahanBersih)}</b> · ${esc(b.nama)} ${
                      b.isActive ? "" : "(Nonaktif)"
                    }</span>
                    <span class="mono b">${formatRupiah(b.hargaSupplier)}/${esc(
                      b.satuan
                    )}</span>
                  </div>`
              )
              .join("")}</div>`;

      return `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(s.namaPt)}</td>
        <td class="c">${esc(s.pic || "-")}</td>
        <td class="c">${esc(s.kontak || "-")}</td>
        <td>${esc(s.alamat || "-")}</td>
        <td>
          <div class="b" style="margin-bottom: 3px;">${s.jumlahBarangAktif} Bahan Aktif (${s.jumlahBarangTotal} Total)</div>
          ${rincianBarangHtml}
        </td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Data Master Supplier</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5px; color: #111; padding: 20px 24px; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .mono { font-family: 'Courier New', monospace; font-variant-numeric: tabular-nums; }
  .sub-cell { font-size: 8.5px; color: #64748b; }

  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 9px; margin-bottom: 18px; }
  .kop-kiri { display: flex; align-items: center; gap: 10px; }
  .kop-logo { width: 46px; height: 46px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 14px; }
  .kop .sub { font-size: 9px; color: #444; margin-top: 3px; line-height: 1.5; max-width: 360px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 15px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 10px; margin-top: 3px; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: top; }
  table.grid thead th { background: #e2e8f0; font-size: 8.5px; text-align: center; color: #334155; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .barang-list { display: flex; flex-direction: column; gap: 2px; }
  .barang-item { display: flex; justify-content: space-between; gap: 8px; font-size: 8.5px; border-top: 1px dashed #e2e8f0; padding-top: 2px; }

  .footer { margin-top: 18px; font-size: 8.5px; color: #777; border-top: 1px solid #ccc; padding-top: 5px; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="kop">
    <div class="kop-kiri">
      ${logoDataUri ? `<img src="${logoDataUri}" alt="Logo" class="kop-logo" />` : ""}
      <div>
        <h1>${esc(PERUSAHAAN.nama)}</h1>
        <div class="sub">${esc(PERUSAHAAN.alamat)}</div>
      </div>
    </div>
    <div class="doc-title">
      <h2>DATA MASTER SUPPLIER</h2>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b> · Total: <b>${suppliers.length} Supplier</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:4%">No</th>
        <th style="width:20%">Nama PT Supplier</th>
        <th style="width:12%">PIC</th>
        <th style="width:12%">Kontak</th>
        <th style="width:20%">Alamat</th>
        <th style="width:32%">Daftar Barang yang Disuplai</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel || `<tr><td colspan="6" class="c">Belum ada data Master Supplier.</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <span>Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}</span>
    <span>Master Supplier (${suppliers.length} Vendor Terdaftar)</span>
  </div>
</body>
</html>`;
}
