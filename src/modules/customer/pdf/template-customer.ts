import type { CustomerDTO } from "../queries";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export function renderLaporanCustomerHtml(customers: CustomerDTO[]): string {
  const logoDataUri = getLogoDataUri();

  const barisTabel = customers
    .map((c, i) => {
      const statusClass = c.isActive ? "hijau" : "abu";
      const statusLabel = c.isActive ? "AKTIF" : "NONAKTIF";

      return `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="c b mono">${esc(c.kodeCustomer)}</td>
        <td>
          <div class="b">${esc(c.nama)}</div>
          <div class="sub-cell">${esc(c.alamat)}</div>
        </td>
        <td class="c">${esc(c.wilayah)}</td>
        <td>
          <div class="b">${esc(c.pic || "-")}</div>
          <div class="sub-cell">${esc(c.telepon || "-")}</div>
        </td>
        <td class="c">${esc(c.sales || "-")}</td>
        <td class="num">
          <div>Satpam: <b>${formatRupiah(c.defaultUangSatpam)}</b></div>
          <div>Gudang: <b>${formatRupiah(c.defaultUangGudang)}</b></div>
        </td>
        <td class="c ${statusClass}">${statusLabel}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Data Master Customer</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5px; color: #111; padding: 20px 24px; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .mono { font-family: 'Courier New', monospace; }
  .sub-cell { font-size: 8.5px; color: #555; margin-top: 2px; line-height: 1.35; }

  .hijau { color: #16a34a; font-weight: bold; background: #f0fdf4; }
  .abu { color: #64748b; font-weight: bold; background: #f1f5f9; }

  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 9px; margin-bottom: 18px; }
  .kop-kiri { display: flex; align-items: center; gap: 10px; }
  .kop-logo { width: 46px; height: 46px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 14px; }
  .kop .sub { font-size: 9px; color: #444; margin-top: 3px; line-height: 1.5; max-width: 360px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 15px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 10px; margin-top: 3px; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: middle; }
  table.grid thead th { background: #e2e8f0; font-size: 8.5px; text-align: center; color: #334155; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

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
      <h2>DATA MASTER CUSTOMER</h2>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b> · Total: <b>${customers.length} Customer</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:4%">No</th>
        <th style="width:10%">Kode</th>
        <th style="width:28%">Nama Customer &amp; Alamat</th>
        <th style="width:12%">Wilayah</th>
        <th style="width:14%">PIC &amp; Telepon</th>
        <th style="width:10%">Sales</th>
        <th style="width:14%">Tarif Default</th>
        <th style="width:8%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel || `<tr><td colspan="8" class="c">Belum ada data Master Customer.</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <span>Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}</span>
    <span>Master Customer (${customers.filter((c) => c.isActive).length} Aktif / ${customers.length} Total)</span>
  </div>
</body>
</html>`;
}
