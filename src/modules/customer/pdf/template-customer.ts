import type { CustomerDTO } from "../queries";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export function renderLaporanCustomerHtml(
  customers: CustomerDTO[],
  bulanLabel?: string
): string {
  const logoDataUri = getLogoDataUri();
  const labelPeriode = bulanLabel || "Bulan Berjalan";

  const grandInternal = customers.reduce((s, c) => s + c.sjInternalCount, 0);
  const grandEksternal = customers.reduce((s, c) => s + c.sjEksternalCount, 0);
  const grandTotalSj = grandInternal + grandEksternal;
  const customerTerpakai = customers.filter((c) => c.totalSjCount > 0).length;

  const barisTabel = customers
    .map((c, i) => {
      const statusClass = c.isActive ? "hijau" : "abu";
      const statusLabel = c.isActive ? "AKTIF" : "NONAKTIF";

      const sjHtml =
        c.totalSjCount > 0
          ? `<div class="sj-aktif">${c.totalSjCount}x SJ</div>
             <div class="sub-cell">${c.sjInternalCount} Int · ${c.sjEksternalCount} Eks</div>`
          : `<span class="sub-cell">0x</span>`;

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
        <td class="c">${sjHtml}</td>
        <td class="c ${statusClass}">${statusLabel}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Data Master Customer — ${esc(labelPeriode)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-size: 11.5px; font-weight: 600; }
  .sub-cell { font-size: 10.5px; color: #334155; margin-top: 2.5px; line-height: 1.38; }
  .sj-aktif { display: inline-block; padding: 2px 8px; border-radius: 4px; background: #dbeafe; color: #1e40af; font-weight: bold; font-size: 12px; }

  .hijau { color: #15803d; font-weight: bold; background: #f0fdf4; }
  .abu { color: #475569; font-weight: bold; background: #f1f5f9; }

  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 16px; }
  .kop-kiri { display: flex; align-items: center; gap: 12px; }
  .kop-logo { width: 50px; height: 50px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 17px; }
  .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.45; max-width: 480px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 18px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 11.5px; margin-top: 3px; color: #1e293b; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; border: 1.5px solid #94a3b8; }
  table.grid th, table.grid td { border: 1px solid #94a3b8; padding: 7px 7px; vertical-align: middle; word-break: break-word; }
  table.grid thead { display: table-header-group; }
  table.grid thead th { background: #e2e8f0; font-size: 10.5px; text-align: center; color: #0f172a; text-transform: uppercase; }
  table.grid tfoot { display: table-row-group; }
  table.grid tfoot td { background: #e2e8f0; font-weight: bold; color: #0f172a; padding: 8px; font-size: 12.5px; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .footer { margin-top: 14px; font-size: 10.5px; color: #475569; border-top: 1px solid #94a3b8; padding-top: 6px; display: flex; justify-content: space-between; gap: 12px; }
  @media print { body { padding: 1px 2px; } }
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
      <div class="meta">Periode Pemakaian SJ: <b>${esc(labelPeriode)}</b></div>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b> · Total: <b>${customers.length} Customer</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:4%">No</th>
        <th style="width:9%">Kode</th>
        <th style="width:24%">Nama Customer &amp; Alamat</th>
        <th style="width:10%">Wilayah</th>
        <th style="width:13%">PIC &amp; Telepon</th>
        <th style="width:9%">Sales</th>
        <th style="width:13%">Tarif Default</th>
        <th style="width:11%">Pemakaian SJ</th>
        <th style="width:7%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel || `<tr><td colspan="9" class="c">Belum ada data Master Customer.</td></tr>`}
    </tbody>
    ${
      customers.length > 0
        ? `<tfoot>
      <tr>
        <td colspan="7" class="num">TOTAL PEMAKAIAN SURAT JALAN TERVERIFIKASI (${esc(labelPeriode.toUpperCase())}) :</td>
        <td class="c">
          <div>${grandTotalSj}x SJ</div>
          <div style="font-size:10.5px;font-weight:normal;color:#1e293b">${grandInternal} Int · ${grandEksternal} Eks (${customerTerpakai} Cust)</div>
        </td>
        <td class="c">${customers.filter((c) => c.isActive).length} Aktif</td>
      </tr>
    </tfoot>`
        : ""
    }
  </table>

  <div class="footer">
    <span>Urutan: Status (Aktif &rarr; Nonaktif) lalu Ranking Pemakaian SJ tertinggi · Hanya menghitung SJ terverifikasi selesai berdasarkan Tanggal SJ</span>
    <span>Master Customer (${customers.filter((c) => c.isActive).length} Aktif / ${customers.length} Total)</span>
  </div>
</body>
</html>`;
}
