import { escapeHtml as esc } from "@/lib/pdf";
import { formatRupiah, formatTanggalID } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";
import type { BukuKasDTO } from "../queries";

const sumberLabel: Record<string, string> = {
  MANUAL: "Manual",
  OPERASIONAL: "Operasional Kantor",
  TRIP: "Settlement Trip",
};

export function renderBukuKasHtml(d: BukuKasDTO): string {
  const baris = d.rows
    .map(
      (r, i) => `
      <tr>
        <td class="c">${i + 1}</td>
        <td class="xs">${esc(r.tanggal)}</td>
        <td class="xs mono">${esc(r.nomorRef)}</td>
        <td class="xs">${esc(r.pemberi)}</td>
        <td class="xs">${esc(r.penerima)}</td>
        <td>
          <div>${esc(r.keterangan)}</div>
          <div class="xs muted">${r.metodeKas === "REKENING" ? "[Transfer / Rekening]" : "[Tunai]"} · ${esc(sumberLabel[r.sumber] ?? r.sumber)}${d.isGabungan ? ` · Cabang ${esc(r.cabangNama)}` : ""}</div>
        </td>
        <td class="num hijau">${r.tipe === "MASUK" ? formatRupiah(r.nominal) : "—"}</td>
        <td class="num merah">${r.tipe === "KELUAR" ? formatRupiah(r.nominal) : "—"}</td>
        <td class="num b">${formatRupiah(r.saldoSesudah)}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Buku Kas Umum</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #0f172a; padding: 20px 24px; line-height: 1.4; }
  .b { font-weight: bold; } .c { text-align: center; } .r { text-align: right; }
  .xs { font-size: 11px; } .muted { color: #475569; }
  .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 600; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .hijau { color: #047857; font-weight: 600; } .merah { color: #b91c1c; font-weight: 600; }

  .kop { display: flex; justify-content: space-between; align-items: flex-start;
         border-bottom: 3px double #111; padding-bottom: 10px; }
  .kop h1 { font-size: 17px; } .kop .sub { font-size: 11px; color: #334155; margin-top: 3px; line-height: 1.5; max-width: 450px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 18px; letter-spacing: 2px; }
  .periode { font-size: 11.5px; margin-top: 4px; }

  table.kas { width: 100%; border-collapse: collapse; margin-top: 12px; border: 1.5px solid #444; }
  table.kas th, table.kas td { border: 1px solid #444; padding: 6px 7px; vertical-align: top; }
  table.kas thead { display: table-header-group; }
  table.kas tfoot { display: table-row-group; } /* FIX: Jangan ulangi total di setiap halaman */
  table.kas th { background: #efefef; font-size: 11px; letter-spacing: 0.3px; }
  table.kas tr { page-break-inside: avoid; }
  tr.saldo-awal td { background: #f8fafc; font-style: italic; font-size: 12px; }
  tr.sub-rekap td { background: #fafafa; font-size: 11px; color: #1e293b; }
  tr.total-bersih td { background: #efefef; font-weight: bold; border-top: 2px solid #111; font-size: 12.5px; }

  .ttd { display: flex; justify-content: space-between; margin-top: 26px; page-break-inside: avoid; }
  .ttd-box { width: 210px; text-align: center; font-size: 11.5px; }
  .ttd-box .garis { margin-top: 56px; border-top: 1px solid #111; padding-top: 5px; }
  .footer { margin-top: 16px; font-size: 10px; color: #475569; border-top: 1px solid #ccc; padding-top: 6px; }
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
      <h2>BUKU KAS UMUM</h2>
      <div class="periode"><b>${esc(d.cabangLabel)}</b> · ${esc(d.metodeLabel)}</div>
      <div class="periode">Periode: <b>${formatTanggalID(d.periodeDari)} — ${formatTanggalID(d.periodeSampai)}</b></div>
    </div>
  </div>

  <table class="kas">
    <thead>
      <tr>
        <th style="width:30px">No</th>
        <th style="width:92px">Tanggal</th>
        <th style="width:110px">No. Ref</th>
        <th style="width:105px">Pemberi</th>
        <th style="width:105px">Penerima</th>
        <th>Keterangan</th>
        <th style="width:80px">Masuk<br/>(Debit)</th>
        <th style="width:80px">Keluar<br/>(Kredit)</th>
        <th style="width:88px">Saldo</th>
      </tr>
    </thead>
    <tbody>
      <tr class="saldo-awal">
        <td colspan="6">Saldo Awal Periode</td>
        <td class="num">—</td>
        <td class="num">—</td>
        <td class="num b">${formatRupiah(d.saldoAwal)}</td>
      </tr>
      ${baris || `<tr><td colspan="9" class="c muted" style="padding:14px">Tidak ada transaksi pada periode ini.</td></tr>`}
    </tbody>
    <tfoot>
      <tr class="sub-rekap">
        <td colspan="6" class="r">Total Mutasi Fisik Kas (Termasuk Putaran Kasbon Trip)</td>
        <td class="num">${formatRupiah(d.totalMasukKotor)}</td>
        <td class="num">${formatRupiah(d.totalKeluarKotor)}</td>
        <td class="num">—</td>
      </tr>
      <tr class="sub-rekap">
        <td colspan="6" class="r">Dikurangi: Pengembalian Sisa Uang Jalan dari Driver</td>
        <td class="num">(${formatRupiah(d.totalPengembalianTrip)})</td>
        <td class="num">(${formatRupiah(d.totalPengembalianTrip)})</td>
        <td class="num">—</td>
      </tr>
      <tr class="total-bersih">
        <td colspan="6" class="c">REALISASI BERSIH PERIODE &amp; SALDO AKHIR</td>
        <td class="num hijau">${formatRupiah(d.totalMasuk)}</td>
        <td class="num merah">${formatRupiah(d.totalKeluar)}</td>
        <td class="num">${formatRupiah(d.saldoAkhir)}</td>
      </tr>
    </tfoot>
  </table>

  <div class="ttd">
    <div class="ttd-box">
      <div>Dibuat oleh,</div>
      <div class="garis b">Admin Keuangan</div>
    </div>
    <div class="ttd-box">
      <div>Disetujui oleh,</div>
      <div class="garis b">Pimpinan / Owner</div>
    </div>
  </div>

  <div class="footer">
    Ledger append-only — koreksi dicatat sebagai jurnal balik, bukan penghapusan ·
    ${d.rows.length} transaksi aktif · Dicetak oleh Sistem Operasional ${esc(PERUSAHAAN.nama)}
  </div>
</body>
</html>`;
}