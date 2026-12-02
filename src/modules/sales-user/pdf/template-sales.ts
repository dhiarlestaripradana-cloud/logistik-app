import type { SalesDTO } from "../queries";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

const levelClass: Record<string, string> = {
  MERAH: "merah",
  KUNING: "kuning",
  HIJAU: "hijau",
};

export function renderLaporanSalesUserHtml(salesList: SalesDTO[]): string {
  const logoDataUri = getLogoDataUri();

  const barisTabel = salesList
    .map((s, i) => {
      const statusClass = s.isActive ? "hijau" : "abu";
      const statusLabel = s.isActive ? "AKTIF" : "NONAKTIF";

      const jkLabel =
        s.jenisKelamin === "PEREMPUAN"
          ? "Perempuan"
          : s.jenisKelamin === "LAKI_LAKI"
            ? "Laki-laki"
            : "";
      const ttl = [s.tempatLahir, s.tanggalLahir].filter(Boolean).join(", ");

      const simHtml =
        s.sims.length === 0
          ? `<span class="sub-cell">Belum diisi</span>`
          : `<div class="sim-list">${s.sims
              .map((sim) => {
                const cls = levelClass[sim.alert.level] ?? "";
                const labelMasa =
                  sim.alert.level === "HIJAU"
                    ? `s/d ${esc(sim.masaBerlakuSim)}`
                    : `${esc(sim.masaBerlakuSim)} (${esc(sim.alert.label)})`;
                return `<div class="sim-item ${cls}">
                  <span><b>SIM ${esc(sim.jenisSim.replaceAll("_", " "))}</b> · ${esc(
                    sim.noSim
                  )}</span>
                  <span><b>${labelMasa}</b></span>
                </div>`;
              })
              .join("")}</div>`;

      return `
      <tr>
        <td class="c">${i + 1}</td>
        <td>
          <div class="b">${esc(s.nama)}</div>
          <div class="sub-cell">@${esc(s.username)}${
            jkLabel ? ` · ${esc(jkLabel)}` : ""
          }</div>
          <div class="scope-tag">Global (Lintas Cabang)</div>
        </td>
        <td class="c">${esc(s.telepon || "-")}</td>
        <td>
          ${ttl ? `<div class="b">${esc(ttl)}</div>` : ""}
          <div class="sub-cell">${esc(s.alamat || "-")}</div>
        </td>
        <td>${simHtml}</td>
        <td class="c ${statusClass}">${statusLabel}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Data Master Sales</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9.5px; color: #111; padding: 20px 24px; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .sub-cell { font-size: 8.5px; color: #555; margin-top: 2px; line-height: 1.35; }
  .scope-tag { display: inline-block; margin-top: 3px; padding: 1.5px 5px; border-radius: 3px; background: #ecfdf5; color: #047857; font-size: 8px; font-weight: bold; }

  .merah { color: #dc2626; font-weight: bold; background: #fef2f2; }
  .kuning { color: #d97706; font-weight: bold; background: #fffbeb; }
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
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: middle; word-break: break-word; }
  table.grid thead th { background: #e2e8f0; font-size: 8.5px; text-align: center; color: #334155; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .sim-list { display: flex; flex-direction: column; gap: 3px; }
  .sim-item { display: flex; justify-content: space-between; gap: 8px; padding: 2px 5px; border-radius: 3px; font-size: 8.5px; }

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
      <h2>DATA MANAJEMEN SALES &amp; SIM</h2>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b> · Total: <b>${salesList.length} Sales</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:4%">No</th>
        <th style="width:18%">Nama Sales &amp; Akun</th>
        <th style="width:12%">Telepon</th>
        <th style="width:24%">TTL &amp; Alamat</th>
        <th style="width:32%">Daftar SIM &amp; Masa Berlaku</th>
        <th style="width:10%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel || `<tr><td colspan="6" class="c">Belum ada data Sales.</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <span>Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}</span>
    <span>Manajemen Sales (${salesList.filter((s) => s.isActive).length} Aktif / ${salesList.length} Total)</span>
  </div>
</body>
</html>`;
}
