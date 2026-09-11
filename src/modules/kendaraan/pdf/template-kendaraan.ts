import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import type { Kendaraan } from "@prisma/client";

// Format tanggal murni Javascript (Tanpa library = bebas error)
const formatTgl = (tgl: Date | string) => {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(tgl));
};

// Helper buat ngitung selisih hari
const hitungSisaHari = (tgl: Date | null) => {
  if (!tgl) return null;
  const selisih = new Date(tgl).getTime() - new Date().getTime();
  return Math.ceil(selisih / (1000 * 3600 * 24));
};

const esc = (s: string | null | undefined) => (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderLaporanKendaraanHtml(kendaraan: Kendaraan[]): string {
  const barisTabel = kendaraan.map((k, i) => {
    const sisaPajak = hitungSisaHari(k.pajakBerlakuSampai);
    const sisaKir = hitungSisaHari(k.kirBerlakuSampai);
    // Rumus Servis = (KM Terakhir Servis + Interval) - Odometer Saat Ini
    const sisaServis = (k.kmServisTerakhir + k.intervalServisKm) - k.odometerSaatIni;

    const classPajak = sisaPajak !== null && sisaPajak <= 7 ? "merah" : sisaPajak !== null && sisaPajak <= 14 ? "kuning" : "hijau";
    const classKir = k.kirBerlakuSampai ? (sisaKir !== null && sisaKir <= 7 ? "merah" : sisaKir !== null && sisaKir <= 14 ? "kuning" : "hijau") : "";
    const classServis = sisaServis <= 0 ? "merah" : sisaServis <= 500 ? "kuning" : "hijau";

    return `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(k.nomorPolisi)}</td>
        <td>${esc(k.merk)} ${esc(k.tipe)} (${k.tahun})</td>
        <td class="c ${classPajak}">
          ${k.pajakBerlakuSampai ? formatTgl(k.pajakBerlakuSampai) : "-"}<br/>
          <b>(${sisaPajak !== null && sisaPajak < 0 ? "Terlambat " + Math.abs(sisaPajak) + " Hari" : sisaPajak + " Hari"})</b>
        </td>
        <td class="c ${classKir}">
          ${k.kirBerlakuSampai 
            ? `${formatTgl(k.kirBerlakuSampai)}<br/><b>(${sisaKir !== null && sisaKir < 0 ? "Terlambat " + Math.abs(sisaKir) + " Hari" : sisaKir + " Hari"})</b>` 
            : "-"
          }
        </td>
        <td class="c ${classServis}">
          ${k.odometerSaatIni.toLocaleString("id-ID")} KM<br/>
          <b>(Sisa: ${sisaServis.toLocaleString("id-ID")} KM)</b>
        </td>
        <td class="c">${esc(String(k.status))}</td>
      </tr>
    `;
  }).join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Status Armada</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #111; padding: 22px 26px; }
  .b { font-weight: bold; } .c { text-align: center; } .num { text-align: right; font-variant-numeric: tabular-nums; }
  
  /* Warna Status Alert */
  .merah { color: #dc2626; font-weight: bold; background: #fef2f2; }
  .kuning { color: #d97706; font-weight: bold; background: #fffbeb; }
  .hijau { color: #16a34a; }
  
  /* Kop Surat ala Laporan Driver */
  .kop { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px double #111; padding-bottom: 9px; margin-bottom: 20px; }
  .kop h1 { font-size: 14px; }
  .kop .sub { font-size: 9px; color: #444; margin-top: 3px; line-height: 1.5; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 15px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 10px; margin-top: 3px; }

  /* Tabel Grid (Excel-like) */
  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; }
  table.grid thead th { background: #e2e8f0; font-size: 9px; text-align: center; color: #334155; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  /* Footer */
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
      <h2>STATUS PAJAK, KIR & SERVIS</h2>
      <div class="meta">Dicetak: <b>${formatTgl(new Date())}</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:5%">No</th>
        <th style="width:13%">No. Polisi</th>
        <th style="width:22%">Armada</th>
        <th style="width:18%">Status Pajak</th>
        <th style="width:18%">Status KIR</th>
        <th style="width:14%">Odometer & Servis</th>
        <th style="width:10%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel}
    </tbody>
  </table>

  <div class="footer">
    Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}