import type { Kendaraan } from "@prisma/client";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { statusDokumen } from "@/lib/utils/alerts";
import {
  BATAS_PERINGATAN_SERVIS_KM,
  BATAS_SERVIS_KM,
  hitungSisaKmServis,
} from "@/lib/utils/armada";
import { formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

const levelClass: Record<string, string> = {
  MERAH: "merah",
  KUNING: "kuning",
  HIJAU: "hijau",
};

export function renderLaporanKendaraanHtml(kendaraan: Kendaraan[]): string {
  const logoDataUri = getLogoDataUri();
  const barisTabel = kendaraan
    .map((k, i) => {
      const pajak = statusDokumen(k.pajakBerlakuSampai);
      const kir = k.kirBerlakuSampai ? statusDokumen(k.kirBerlakuSampai) : null;
      const sisaServis = hitungSisaKmServis(k);

      const classPajak = levelClass[pajak.level];
      const classKir = kir ? levelClass[kir.level] : "";
      const classServis =
        sisaServis <= BATAS_SERVIS_KM
          ? "merah"
          : sisaServis <= BATAS_PERINGATAN_SERVIS_KM
            ? "kuning"
            : "hijau";

      return `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(k.nomorPolisi)}</td>
        <td>${esc(k.merk)} ${esc(k.tipe)} (${k.tahun})</td>
        <td class="c ${classPajak}">
          ${formatTanggalID(k.pajakBerlakuSampai)}<br/>
          <b>(${esc(pajak.label)})</b>
        </td>
        <td class="c ${classKir}">
          ${
            k.kirBerlakuSampai && kir
              ? `${formatTanggalID(k.kirBerlakuSampai)}<br/><b>(${esc(kir.label)})</b>`
              : "-"
          }
        </td>
        <td class="c ${classServis}">
          ${k.odometerSaatIni.toLocaleString("id-ID")} KM<br/>
          <b>(Sisa: ${sisaServis.toLocaleString("id-ID")} KM)</b>
        </td>
        <td class="c">${esc(String(k.status).replaceAll("_", " "))}</td>
      </tr>
    `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Status Armada</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
  .b { font-weight: bold; } .c { text-align: center; } .num { text-align: right; font-variant-numeric: tabular-nums; }
  
  .merah { color: #b91c1c; font-weight: bold; background: #fef2f2; }
  .kuning { color: #b45309; font-weight: bold; background: #fffbeb; }
  .hijau { color: #15803d; font-weight: 600; }
  
  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 16px; }
  .kop-kiri { display: flex; align-items: center; gap: 12px; }
  .kop-logo { width: 50px; height: 50px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 17px; }
  .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.45; max-width: 480px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 18px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 11.5px; margin-top: 3px; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; border: 1.5px solid #94a3b8; }
  table.grid th, table.grid td { border: 1px solid #94a3b8; padding: 7px 8px; }
  table.grid thead th { background: #e2e8f0; font-size: 10.5px; text-align: center; color: #0f172a; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .footer { margin-top: 16px; font-size: 10.5px; color: #475569; border-top: 1px solid #94a3b8; padding-top: 6px; }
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
      <h2>STATUS PAJAK, KIR &amp; SERVIS</h2>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b></div>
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
        <th style="width:14%">Odometer &amp; Servis</th>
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
