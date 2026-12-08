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
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .sub-cell { font-size: 10.5px; color: #334155; margin-top: 2.5px; line-height: 1.38; }
  .scope-tag { display: inline-block; margin-top: 3px; padding: 2px 6px; border-radius: 4px; background: #d1fae5; color: #065f46; font-size: 10px; font-weight: bold; }

  .merah { color: #b91c1c; font-weight: bold; background: #fef2f2; }
  .kuning { color: #b45309; font-weight: bold; background: #fffbeb; }
  .hijau { color: #15803d; font-weight: bold; background: #f0fdf4; }
  .abu { color: #475569; font-weight: bold; background: #f1f5f9; }

  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 16px; }
  .kop-kiri { display: flex; align-items: center; gap: 12px; }
  .kop-logo { width: 50px; height: 50px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 17px; }
  .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.45; max-width: 480px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 18px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 11.5px; margin-top: 3px; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 8px; border: 1.5px solid #94a3b8; }
  table.grid th, table.grid td { border: 1px solid #94a3b8; padding: 7px 8px; vertical-align: middle; word-break: break-word; }
  table.grid thead th { background: #e2e8f0; font-size: 10.5px; text-align: center; color: #0f172a; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .sim-list { display: flex; flex-direction: column; gap: 4px; }
  .sim-item { display: flex; justify-content: space-between; gap: 8px; padding: 3px 6px; border-radius: 4px; font-size: 11px; }

  .footer { margin-top: 16px; font-size: 10.5px; color: #475569; border-top: 1px solid #94a3b8; padding-top: 6px; display: flex; justify-content: space-between; }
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
