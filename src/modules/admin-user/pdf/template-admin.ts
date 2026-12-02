import type { AdminUserDTO } from "../queries";
import { PERMISSION_CATALOG } from "@/lib/permissions";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

const PERM_LABEL_MAP = new Map(PERMISSION_CATALOG.map((p) => [p.key, p.label]));

export function renderLaporanAdminHtml(admins: AdminUserDTO[]): string {
  const logoDataUri = getLogoDataUri();

  const barisTabel = admins
    .map((a, i) => {
      const statusClass = a.isActive ? "hijau" : "abu";
      const statusLabel = a.isActive ? "AKTIF" : "NONAKTIF";
      const cabangClass = a.cabangNama ? "biru" : "abu";
      const cabangLabel = a.cabangNama ? `Cabang ${a.cabangNama}` : "Semua Cabang";

      const jkLabel =
        a.jenisKelamin === "PEREMPUAN"
          ? "Perempuan"
          : a.jenisKelamin === "LAKI_LAKI"
            ? "Laki-laki"
            : "";
      const ttl = [a.tempatLahir, a.tanggalLahir].filter(Boolean).join(", ");

      const izinHtml =
        a.allowedMenus.length === 0
          ? `<span class="sub-cell">Tidak ada menu</span>`
          : `<div class="chip-wrap">${a.allowedMenus
              .map(
                (k) =>
                  `<span class="chip">${esc(PERM_LABEL_MAP.get(k) ?? k)}</span>`
              )
              .join("")}</div>`;

      return `
      <tr>
        <td class="c">${i + 1}</td>
        <td>
          <div class="b">${esc(a.nama)}</div>
          <div class="sub-cell">@${esc(a.username)}${
            jkLabel ? ` · ${esc(jkLabel)}` : ""
          }</div>
          <div class="role-tag">${esc(a.namaRole)}</div>
        </td>
        <td class="c"><span class="badge ${cabangClass}">${esc(cabangLabel)}</span></td>
        <td>
          <div class="b mono">NIK: ${esc(a.nik || "-")}</div>
          <div class="sub-cell">Telp: ${esc(a.telepon || "-")}</div>
        </td>
        <td>
          ${ttl ? `<div class="b">${esc(ttl)}</div>` : ""}
          <div class="sub-cell">${esc(a.alamat || "-")}</div>
        </td>
        <td>${izinHtml}</td>
        <td class="c ${statusClass}">${statusLabel}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Data Master Admin</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9px; color: #111; padding: 20px 24px; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .mono { font-family: 'Courier New', monospace; font-size: 8.5px; }
  .sub-cell { font-size: 8px; color: #555; margin-top: 2px; line-height: 1.35; }
  .role-tag { display: inline-block; margin-top: 3px; padding: 1.5px 5px; border-radius: 3px; background: #f1f5f9; color: #334155; font-size: 8px; font-weight: bold; }

  .hijau { color: #16a34a; font-weight: bold; background: #f0fdf4; }
  .abu { color: #64748b; font-weight: bold; background: #f1f5f9; }
  .biru { color: #1d4ed8; font-weight: bold; background: #eff6ff; }
  .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 8px; }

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
  table.grid thead th { background: #e2e8f0; font-size: 8px; text-align: center; color: #334155; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  table.grid tr:nth-child(even) { background: #f8fafc; }

  .chip-wrap { display: flex; flex-wrap: wrap; gap: 3px; }
  .chip { display: inline-block; padding: 1.5px 5px; border-radius: 3px; background: #e2e8f0; color: #1e293b; font-size: 7.5px; font-weight: bold; }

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
      <h2>DATA MANAJEMEN ADMIN &amp; STAF</h2>
      <div class="meta">Dicetak: <b>${formatTanggalID(new Date())}</b> · Total: <b>${admins.length} Akun</b></div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:4%">No</th>
        <th style="width:19%">Nama Admin &amp; Jabatan</th>
        <th style="width:12%">Cabang</th>
        <th style="width:16%">NIK &amp; Kontak</th>
        <th style="width:19%">TTL &amp; Alamat</th>
        <th style="width:22%">Hak Akses Menu / Tools</th>
        <th style="width:8%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${barisTabel || `<tr><td colspan="7" class="c">Belum ada data Admin &amp; Staf.</td></tr>`}
    </tbody>
  </table>

  <div class="footer">
    <span>Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}</span>
    <span>Manajemen Admin &amp; Staf (${admins.filter((a) => a.isActive).length} Aktif / ${admins.length} Total)</span>
  </div>
</body>
</html>`;
}
