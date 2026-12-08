import { escapeHtml as esc } from "@/lib/pdf";
import { formatRupiah } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import type { LaporanAuditParkirDTO } from "../queries";

export function renderLaporanAuditParkirHtml(d: LaporanAuditParkirDTO): string {
  const tabelGrup = d.grup.map(g => `
    <div class="cust-header">
      <div class="cust-name">${esc(g.customerNama)}</div>
      <div class="cust-area">Wilayah: ${esc(g.wilayah)}</div>
    </div>
    <table class="grid">
      <thead>
        <tr>
          <th style="width:25%">Tanggal</th>
          <th style="width:45%">Driver</th>
          <th style="width:30%">Nominal Parkir</th>
        </tr>
      </thead>
      <tbody>
        ${g.riwayat.map(r => `
          <tr>
            <td class="c">${esc(r.tanggal)}</td>
            <td>${esc(r.driver)}</td>
            <td class="num ${r.nominal === 0 ? "gratis" : "b"}">
              ${r.nominal === 0 ? "Rp 0 (Tidak Input/Gratis)" : formatRupiah(r.nominal)}
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `).join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Audit Parkir Customer</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
  .b { font-weight: bold; } .c { text-align: center; } .num { text-align: right; font-variant-numeric: tabular-nums; }
  .gratis { color: #047857; font-style: italic; font-weight: 600; }
  
  .kop { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 20px; }
  .kop h1 { font-size: 17px; }
  .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.5; max-width: 370px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 17px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 11.5px; margin-top: 3px; }

  .cust-header { background: #f1f5f9; border-left: 4px solid #0f172a; padding: 7px 11px; margin-top: 16px; margin-bottom: 5px; display: flex; justify-content: space-between; align-items: center; }
  .cust-name { font-size: 13.5px; font-weight: bold; color: #0f172a; }
  .cust-area { font-size: 11px; color: #334155; font-weight: 600; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; border: 1.5px solid #94a3b8; }
  table.grid th, table.grid td { border: 1px solid #94a3b8; padding: 7px 9px; }
  table.grid thead th { background: #e2e8f0; font-size: 11px; text-align: center; color: #1e293b; }
  table.grid tr { page-break-inside: avoid; }

  .footer { margin-top: 20px; font-size: 10px; color: #475569; border-top: 1px solid #ccc; padding-top: 6px; }
  @media print { body { padding: 1px 2px; } }
</style>
</head>
<body>
  <div class="kop">
    <div>
      <h1>${esc(PERUSAHAAN.nama)}</h1>
      <div class="sub">${esc(PERUSAHAAN.alamat)}<br/>${esc(PERUSAHAAN.telepon)}</div>
    </div>
    <div class="doc-title">
      <h2>AUDIT PARKIR CUSTOMER</h2>
      <div class="meta">Periode: <b>${esc(d.periodeLabel)}</b></div>
    </div>
  </div>

  ${tabelGrup || `<div class="c" style="margin-top: 30px; color: #666;">Tidak ada riwayat kunjungan pada periode ini.</div>`}

  <div class="footer">
    Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}
