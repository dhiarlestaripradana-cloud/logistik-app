import { formatRupiah } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import type { LaporanAuditParkirDTO } from "../queries";

const esc = (s: string | null | undefined) => (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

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
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #111; padding: 22px 26px; }
  .b { font-weight: bold; } .c { text-align: center; } .num { text-align: right; font-variant-numeric: tabular-nums; }
  .gratis { color: #059669; font-style: italic; }
  
  .kop { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px double #111; padding-bottom: 9px; margin-bottom: 20px; }
  .kop h1 { font-size: 14px; }
  .kop .sub { font-size: 9px; color: #444; margin-top: 3px; line-height: 1.5; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 15px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 10px; margin-top: 3px; }

  .cust-header { background: #f1f5f9; border-left: 4px solid #0f172a; padding: 6px 10px; margin-top: 16px; margin-bottom: 4px; display: flex; justify-content: space-between; align-items: center; }
  .cust-name { font-size: 11px; font-weight: bold; color: #0f172a; }
  .cust-area { font-size: 9px; color: #475569; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; }
  table.grid thead th { background: #e2e8f0; font-size: 9px; text-align: center; color: #334155; }
  table.grid tr { page-break-inside: avoid; }

  .footer { margin-top: 20px; font-size: 8.5px; color: #777; border-top: 1px solid #ccc; padding-top: 5px; }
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