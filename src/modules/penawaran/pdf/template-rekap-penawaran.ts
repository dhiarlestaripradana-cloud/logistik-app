import type { SuratPenawaranListDTO } from "../queries";
import { escapeHtml as esc, getLogoDataUri } from "@/lib/pdf";
import { formatRupiah, formatTanggalID, toMoney } from "@/lib/utils/date";
import { PERUSAHAAN } from "@/modules/perjalanan/pdf/template";

export function renderRekapPenawaranHtml(
  rows: SuratPenawaranListDTO[],
  filterInfo: {
    startDate?: string;
    endDate?: string;
    customer?: string;
    barangLabel?: string;
  }
): string {
  const logoDataUri = getLogoDataUri();

  const totalGrandTotal = toMoney(
    rows.reduce((sum, r) => sum + r.grandTotal, 0)
  );
  const totalSubtotalJual = toMoney(
    rows.reduce((sum, r) => sum + r.subtotal, 0)
  );
  const totalModalSemua = toMoney(
    rows.reduce((sum, r) => sum + r.totalModalHpp, 0)
  );
  const totalLabaBersihSemua = toMoney(
    rows.reduce((sum, r) => sum + r.estimasiLabaBersih, 0)
  );

  const periodeLabel =
    filterInfo.startDate && filterInfo.endDate
      ? `${filterInfo.startDate} s/d ${filterInfo.endDate}`
      : filterInfo.startDate
        ? `Mulai ${filterInfo.startDate}`
        : filterInfo.endDate
          ? `Sampai ${filterInfo.endDate}`
          : "Semua Periode";

  const barisTabel = rows
    .map((r, i) => {
      const statusClass = r.status === "DEAL" ? "hijau" : "kuning";
      const groupAltClass = i % 2 === 1 ? "group-alt" : "";
      const rowSpan = Math.max(1, r.items.length);

      if (r.items.length === 0) {
        return `
        <tr class="${groupAltClass}">
          <td class="c">${i + 1}</td>
          <td>
            <div class="b mono">${esc(r.nomorSurat)}</div>
            <div class="sub-cell">${esc(r.tanggal)}</div>
          </td>
          <td>
            <div class="b">${esc(r.namaCustomer)}</div>
            <div class="sub-cell">PIC: ${esc(r.picCustomer || "-")} · Sales: ${esc(r.namaSales || "-")}</div>
          </td>
          <td colspan="6" class="c sub-cell">Tidak ada rincian barang</td>
          <td class="num mono b">${formatRupiah(r.grandTotal)}</td>
          <td class="c ${statusClass}">${esc(r.status)}</td>
        </tr>`;
      }

      return r.items
        .map((it, idx) => {
          const aliasBadge =
            it.namaAlias && it.namaAlias.trim() !== ""
              ? ` <span class="alias-tag">[PDF: ${esc(it.namaAlias)}]</span>`
              : "";
          const qty = Number(it.qty) || 0;
          const subtotalHppItem = toMoney(it.hppSnapshot * qty);
          const totalModalItemPlusTitipan = toMoney(
            subtotalHppItem + it.totalBiayaKemasan + it.totalCrn
          );
          const labaTotalItem = toMoney(
            it.hargaJualFinal - totalModalItemPlusTitipan
          );
          const labaSatuanItem =
            qty > 0 ? toMoney(labaTotalItem / qty) : 0;
          const labaClass = labaTotalItem >= 0 ? "laba-pos" : "laba-neg";
          const sign = labaTotalItem >= 0 ? "+" : "";

          if (idx === 0) {
            return `
            <tr class="${groupAltClass}">
              <td class="c" rowspan="${rowSpan}">${i + 1}</td>
              <td rowspan="${rowSpan}">
                <div class="b mono">${esc(r.nomorSurat)}</div>
                <div class="sub-cell">${esc(r.tanggal)}</div>
              </td>
              <td rowspan="${rowSpan}">
                <div class="b">${esc(r.namaCustomer)}</div>
                <div class="sub-cell">PIC: ${esc(r.picCustomer || "-")} · Sales: ${esc(r.namaSales || "-")}</div>
              </td>
              <td><b>${esc(it.kodeBarang)}</b> · ${esc(it.namaBarang)}${aliasBadge}</td>
              <td class="c mono b">${it.qty.toLocaleString("id-ID")} ${esc(it.satuan)}</td>
              <td class="num mono">${formatRupiah(it.hppSnapshot)}/${esc(it.satuan)}</td>
              <td class="num mono b">${formatRupiah(subtotalHppItem)}</td>
              <td class="num mono">@${formatRupiah(it.hargaSatuanAkhir)}<br/><b>${formatRupiah(it.hargaJualFinal)}</b></td>
              <td class="num mono ${labaClass}">${sign}@${formatRupiah(labaSatuanItem)}<br/><b>${sign}${formatRupiah(labaTotalItem)}</b></td>
              <td class="num mono b" rowspan="${rowSpan}">
                ${formatRupiah(r.grandTotal)}
                ${r.pajakPersen > 0 ? `<div class="sub-cell">(Inc. PPN ${r.pajakPersen}%)</div>` : ""}
              </td>
              <td class="c ${statusClass}" rowspan="${rowSpan}">${esc(r.status)}</td>
            </tr>`;
          }

          return `
            <tr class="${groupAltClass}">
              <td><b>${esc(it.kodeBarang)}</b> · ${esc(it.namaBarang)}${aliasBadge}</td>
              <td class="c mono b">${it.qty.toLocaleString("id-ID")} ${esc(it.satuan)}</td>
              <td class="num mono">${formatRupiah(it.hppSnapshot)}/${esc(it.satuan)}</td>
              <td class="num mono b">${formatRupiah(subtotalHppItem)}</td>
              <td class="num mono">@${formatRupiah(it.hargaSatuanAkhir)}<br/><b>${formatRupiah(it.hargaJualFinal)}</b></td>
              <td class="num mono ${labaClass}">${sign}@${formatRupiah(labaSatuanItem)}<br/><b>${sign}${formatRupiah(labaTotalItem)}</b></td>
            </tr>`;
        })
        .join("");
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Rekap Surat Penawaran</title>
<style>
  @page {
    size: A4 landscape;
    margin: 10mm;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9px; color: #111; padding: 14px 18px; }
  .b { font-weight: bold; }
  .c { text-align: center; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .mono { font-family: 'Courier New', monospace; font-variant-numeric: tabular-nums; }
  .sub-cell { font-size: 8px; color: #555; margin-top: 2px; line-height: 1.3; }

  .hijau { color: #15803d; font-weight: bold; background: #f0fdf4; }
  .kuning { color: #b45309; font-weight: bold; background: #fffbeb; }
  .laba-pos { color: #15803d; font-weight: bold; }
  .laba-neg { color: #dc2626; font-weight: bold; }
  .alias-tag { color: #1d4ed8; font-weight: bold; font-size: 8px; }

  .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px double #111; padding-bottom: 8px; margin-bottom: 14px; }
  .kop-kiri { display: flex; align-items: center; gap: 10px; }
  .kop-logo { width: 44px; height: 44px; object-fit: contain; flex-shrink: 0; }
  .kop h1 { font-size: 14px; }
  .kop .sub { font-size: 8.5px; color: #444; margin-top: 2px; line-height: 1.4; max-width: 420px; }
  .doc-title { text-align: right; }
  .doc-title h2 { font-size: 14px; letter-spacing: 0.8px; }
  .doc-title .meta { font-size: 9px; margin-top: 3px; color: #334155; }

  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 5px 6px; vertical-align: middle; }
  table.grid thead th { background: #0f172a; font-size: 8px; text-align: center; color: #ffffff; text-transform: uppercase; }
  table.grid tr { page-break-inside: avoid; }
  .group-alt td { background: #f8fafc; }
  table.grid tfoot td { background: #f1f5f9; font-weight: bold; border-top: 2px solid #0f172a; padding: 6px; }

  .footer { margin-top: 14px; font-size: 8px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 5px; display: flex; justify-content: space-between; }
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
      <h2>LAPORAN REKAP SURAT PENAWARAN (INTERNAL)</h2>
      <div class="meta">
        Periode: <b>${esc(periodeLabel)}</b> · Dicetak: <b>${formatTanggalID(new Date())}</b>
        ${filterInfo.customer ? ` · Filter PT: <b>${esc(filterInfo.customer)}</b>` : ""}
      </div>
    </div>
  </div>

  <table class="grid">
    <thead>
      <tr>
        <th style="width:3%">No</th>
        <th style="width:11%">No. Surat &amp; Tanggal</th>
        <th style="width:14%">Perusahaan / PIC / Sales</th>
        <th style="width:18%">Nama Barang (Asli &amp; Label PDF)</th>
        <th style="width:6%">Qty</th>
        <th style="width:9%">HPP / Satuan</th>
        <th style="width:9%">Subtotal HPP Item</th>
        <th style="width:10%">Harga Jual Item</th>
        <th style="width:9%">Est. Laba</th>
        <th style="width:7%">Grand Total</th>
        <th style="width:4%">Status</th>
      </tr>
    </thead>
    <tbody>
      ${
        barisTabel ||
        `<tr><td colspan="11" class="c">Tidak ada data Surat Penawaran pada filter/periode ini.</td></tr>`
      }
    </tbody>
    ${
      rows.length > 0
        ? `<tfoot>
      <tr>
        <td colspan="6" class="num">TOTAL KESELURUHAN (${rows.length} Surat Penawaran)</td>
        <td class="num mono">${formatRupiah(totalModalSemua)}</td>
        <td class="num mono">${formatRupiah(totalSubtotalJual)}</td>
        <td class="num mono ${totalLabaBersihSemua >= 0 ? "laba-pos" : "laba-neg"}">
          ${totalLabaBersihSemua >= 0 ? "+" : ""}${formatRupiah(totalLabaBersihSemua)}
        </td>
        <td class="num mono">${formatRupiah(totalGrandTotal)}</td>
        <td class="c">${rows.filter((r) => r.status === "DEAL").length} DEAL</td>
      </tr>
    </tfoot>`
        : ""
    }
  </table>

  <div class="footer">
    <span>Dokumen Rahasia Internal &mdash; ${esc(PERUSAHAAN.nama)}</span>
    <span>Total: ${rows.length} Surat Penawaran (${rows.filter((r) => r.status === "DEAL").length} DEAL / ${rows.filter((r) => r.status !== "DEAL").length} DRAFT)</span>
  </div>
</body>
</html>`;
}
