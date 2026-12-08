import { escapeHtml as esc } from "@/lib/pdf";
import { formatRupiah } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import type { LaporanOperasionalDTO } from "../queries";

// =====================================================================
//  PDF LAPORAN OPERASIONAL PERIODIK (gaya spreadsheet).
//  Header tabel hijau, border solid — meniru tampilan Excel.
// =====================================================================

const rp = (n: number) => (n > 0 ? formatRupiah(n) : "-");
const ket = (list: string[]) => list.length ? `<div class="ket">(${esc(list.join(" ; "))})</div>` : "";

export function renderLaporanOperasionalHtml(d: LaporanOperasionalDTO): string {
  // ── Tabel 1: TOTAL OPERASIONAL CUSTOMER ──
  const baris1 = d.tabel1.map((r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(r.driver)}${ket(r.catatanDriver)}</td>
        <td class="num">${rp(r.satpam)}</td>
        <td class="num">${rp(r.gudang)}</td>
        <td class="num">${rp(r.pakOgah)}</td>
        <td class="num">${rp(r.parkir)}</td>
        <td class="num">${rp(r.steam)}</td>
        <td class="num">${rp(r.servis)}${ket(r.ketServis)}</td>
        <td class="num">${rp(r.lain)}${ket(r.ketLain)}</td>
        <td class="num b">${rp(r.total)}</td>
        <td class="c">${r.jumlahTujuan}</td>
      </tr>`).join("");

  const t1 = d.total1;
  const totalRow1 = `
      <tr class="total">
        <td class="c" colspan="2">TOTAL</td>
        <td class="num">${rp(t1.satpam)}</td>
        <td class="num">${rp(t1.gudang)}</td>
        <td class="num">${rp(t1.pakOgah)}</td>
        <td class="num">${rp(t1.parkir)}</td>
        <td class="num">${rp(t1.steam)}</td>
        <td class="num">${rp(t1.servis)}</td>
        <td class="num">${rp(t1.lain)}</td>
        <td class="num">${rp(t1.total)}</td>
        <td class="c">${t1.jumlahTujuan}</td>
      </tr>`;

  // ── Tabel 2: TOTAL PEMBELIAN BBM ──
  const baris2 = d.tabel2.map((r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(r.driver)}</td>
        <td class="mono">${esc(r.plat)}</td>
        <td>${esc(r.jenisKendaraan)}</td>
        <td>${esc(r.jenisBbm)}</td>
        <td class="num b">${rp(r.totalBbm)}</td>
      </tr>`).join("");

  const totalRow2 = `
      <tr class="total">
        <td class="c" colspan="5">TOTAL PEMBELIAN BBM</td>
        <td class="num">${rp(d.total2Bbm)}</td>
      </tr>`;

  // ── Tabel 3: RINCIAN RUTE DRIVER ──
  const baris3 = d.tabel3?.map((r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="b">${esc(r.driver)}</td>
        <td class="c">${esc(r.tanggal)}</td>
        <td class="mono c">${esc(r.noSuratJalan)}</td>
        <td>${esc(r.namaCustomer)}</td>
        <td>${esc(r.wilayah)}</td>
      </tr>`).join("");

  // ── Tabel 4: HISTORI PARKIR (BARU) ──
  const baris4 = d.tabel4?.map((r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="c">${esc(r.tanggal)}</td>
        <td class="b">${esc(r.driver)}</td>
        <td>${esc(r.customer)}</td>
        <td class="num b">${rp(r.nominal)}</td>
      </tr>`).join("");

  // ── Tabel 5: SJ EKSTERNAL (BARU) ──
  const baris5 = d.tabel5?.map((r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="c">${esc(r.tanggal)}</td>
        <td class="mono c">${esc(r.nomorSj)}</td>
        <td>${esc(r.pengirim)}</td>
        <td class="b">${esc(r.customer)}</td>
        <td>${esc(r.keterangan)}</td>
      </tr>`).join("");

  const kosong = (colspan: number) => `<tr><td colspan="${colspan}" class="c muted" style="padding:14px">Tidak ada data pada periode/filter ini.</td></tr>`;

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Operasional — ${esc(d.modeLabel)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #0f172a; padding: 18px 22px; line-height: 1.4; }
  .b { font-weight: bold; } .c { text-align: center; } .muted { color: #475569; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

  .kop { display: flex; justify-content: space-between; align-items: flex-start;
         border-bottom: 3px double #111; padding-bottom: 10px; }
  .kop h1 { font-size: 17px; }
  .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.5; max-width: 460px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 18px; letter-spacing: 1px; }
  .doc-title .meta { font-size: 11.5px; margin-top: 3px; }
  .doc-title .mode { display: inline-block; margin-top: 4px; padding: 3px 11px;
                      background: #065f46; color: #fff; border-radius: 10px; font-size: 10.5px; font-weight: bold; }

  h3.judul-tabel { margin: 16px 0 7px; font-size: 13px; letter-spacing: 0.4px;
                   color: #065f46; border-left: 4px solid #059669; padding-left: 8px; page-break-before: auto; }
  
  .page-break-before { page-break-before: always; margin-top: 20px; }

  table.grid { width: 100%; border-collapse: collapse; border: 1.5px solid #333; }
  table.grid th, table.grid td { border: 1px solid #333; padding: 6px 7px; vertical-align: middle; }
  table.grid td { vertical-align: top; }
  
  .ket { font-weight: normal; font-size: 10px; color: #1e293b;
         line-height: 1.4; margin-top: 3px; text-align: left;
         white-space: normal; word-break: break-word; }

  table.grid thead { display: table-header-group; }
  table.grid tfoot { display: table-row-group; }
  table.grid thead th { background: #059669; color: #fff; font-size: 10.5px;
                        letter-spacing: 0.3px; text-align: center; }
  table.grid tbody tr:nth-child(even) td { background: #f0fdf4; }
  table.grid tr { page-break-inside: avoid; }
  tr.total td { background: #d1fae5 !important; font-weight: bold; border-top: 2px solid #059669; font-size: 12px; }

  .footer { margin-top: 16px; font-size: 10px; color: #475569; border-top: 1px solid #ccc; padding-top: 6px; }
  .ttd { display: flex; justify-content: flex-end; gap: 60px; margin-top: 26px; page-break-inside: avoid; }
  .ttd-box { width: 210px; text-align: center; font-size: 11.5px; }
  .ttd-box .garis { margin-top: 54px; border-top: 1px solid #111; padding-top: 5px; }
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
      <h2>LAPORAN OPERASIONAL</h2>
      <div class="meta">Periode: <b>${esc(d.periodeLabel)}</b></div>
      <div class="mode">${esc(d.modeLabel)}</div>
    </div>
  </div>

  <h3 class="judul-tabel">TABEL 1 — TOTAL OPERASIONAL CUSTOMER (per Driver)</h3>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:30px">NO</th>
        <th style="width:185px">DRIVER</th>
        <th>SATPAM</th>
        <th>GUDANG</th>
        <th>P OGAH</th>
        <th>PARKIR</th>
        <th>STEAM</th>
        <th>SERVIS</th>
        <th style="min-width:140px">KET. LAIN</th>
        <th>TOTAL</th>
        <th style="width:52px">CUST.<br/>(tujuan)</th>
      </tr>
    </thead>
    <tbody>
      ${baris1 || kosong(11)}
    </tbody>
    ${d.tabel1.length ? `<tfoot>${totalRow1}</tfoot>` : ""}
  </table>

  <h3 class="judul-tabel">TABEL 2 — TOTAL PEMBELIAN BBM</h3>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:26px">NO</th>
        <th style="width:120px">DRIVER</th>
        <th style="width:90px">PLAT KENDARAAN</th>
        <th>JENIS KENDARAAN</th>
        <th>JENIS BBM</th>
        <th style="width:120px">TOTAL PEMBELIAN BBM</th>
      </tr>
    </thead>
    <tbody>
      ${baris2 || kosong(6)}
    </tbody>
    ${d.tabel2.length ? `<tfoot>${totalRow2}</tfoot>` : ""}
  </table>

  <h3 class="judul-tabel page-break-before">TABEL 3 — RINCIAN RUTE DRIVER</h3>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:26px">NO</th>
        <th style="width:110px">DRIVER</th>
        <th style="width:70px">TANGGAL</th>
        <th style="width:100px">NO. SURAT JALAN</th>
        <th>NAMA CUSTOMER</th>
        <th>WILAYAH</th>
      </tr>
    </thead>
    <tbody>
      ${baris3 || kosong(6)}
    </tbody>
  </table>

  <h3 class="judul-tabel page-break-before">TABEL 4 — HISTORI PARKIR CUSTOMER</h3>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:26px">NO</th>
        <th style="width:70px">TANGGAL</th>
        <th style="width:110px">DRIVER</th>
        <th>CUSTOMER (Titik Drop)</th>
        <th style="width:100px">NOMINAL PARKIR</th>
      </tr>
    </thead>
    <tbody>
      ${baris4 || kosong(5)}
    </tbody>
  </table>

  <h3 class="judul-tabel page-break-before">TABEL 5 — REKAP SURAT JALAN EKSTERNAL</h3>
  <table class="grid">
    <thead>
      <tr>
        <th style="width:26px">NO</th>
        <th style="width:70px">TANGGAL</th>
        <th style="width:100px">NO. SJ</th>
        <th style="width:120px">PENGIRIM</th>
        <th>CUSTOMER</th>
        <th>KETERANGAN</th>
      </tr>
    </thead>
    <tbody>
      ${baris5 || kosong(6)}
    </tbody>
  </table>

  <div class="ttd">
    <div class="ttd-box">
      <div>Mengetahui / Menyetujui,</div>
      <div class="garis b">Pimpinan / Owner</div>
    </div>
  </div>

  <div class="footer">
    SATPAM &amp; GUDANG = uang drop (komitmen toko) · JENIS BBM = produk yang tercatat
    saat pembelian oleh driver · hanya trip berstatus SELESAI yang direkap ·
    Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}