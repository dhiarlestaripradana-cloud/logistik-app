import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import "dayjs/locale/id";

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale("id");

// -------------------------------------------------------------
//  Sentral penanganan waktu WIB (Asia/Jakarta, UTC+7).
//  Catatan owner: driver bisa input laporan tengah malam — kita
//  hitung "hari ini" berdasarkan tanggal WIB, BUKAN UTC server,
//  agar tidak ada pergeseran hari.
// -------------------------------------------------------------

export const TZ_WIB = "Asia/Jakarta";

/** Waktu sekarang di zona WIB. */
export function nowWIB() {
  return dayjs().tz(TZ_WIB);
}

/** Awal hari (00:00) WIB untuk tanggal tertentu — dasar semua perhitungan selisih hari. */
export function startOfDayWIB(date?: Date | string) {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return dayjs.tz(date.trim(), TZ_WIB).startOf("day");
  }
  return (date ? dayjs(date) : dayjs()).tz(TZ_WIB).startOf("day");
}

/**
 * Selisih hari kalender WIB antara `target` dan hari ini.
 * Positif = target di masa depan (mis. jatuh tempo 14 hari lagi).
 * Negatif = target sudah lewat (mis. pajak telat 3 hari).
 */
export function selisihHariWIB(target: Date | string): number {
  return startOfDayWIB(target).diff(startOfDayWIB(), "day");
}

/** Umur kendaraan (derived, tidak disimpan) — Blueprint 4.1. */
export function umurKendaraan(tanggalPembelian: Date | string): {
  tahun: number;
  bulan: number;
  label: string;
} {
  const beli = startOfDayWIB(tanggalPembelian);
  const kini = startOfDayWIB();
  const totalBulan = kini.diff(beli, "month");
  const tahun = Math.floor(totalBulan / 12);
  const bulan = totalBulan % 12;
  return { tahun, bulan, label: `${tahun} tahun ${bulan} bulan` };
}

/** Format tanggal Indonesia, mis. "11 Juli 2026". */
export function formatTanggalID(date: Date | string): string {
  return dayjs(date).tz(TZ_WIB).format("D MMMM YYYY");
}

/** Format tanggal YYYY-MM-DD di zona WIB (untuk input[type=date] & DTO). */
export function formatDateInputWIB(date: Date | string): string {
  return dayjs(date).tz(TZ_WIB).format("YYYY-MM-DD");
}

/** Format tanggal & waktu ringkas WIB, mis. "11 Jul 2026 · 14.30". */
export function formatWaktuWIB(date: Date | string): string {
  return dayjs(date).tz(TZ_WIB).format("D MMM YYYY · HH.mm");
}

/**
 * Menghasilkan Date UTC murni (00:00:00Z) berdasarkan tanggal kalender WIB saat ini.
 * Mencegah pergeseran hari pada kolom PostgreSQL `@db.Date` saat transaksi terjadi
 * pada dini hari (00:00–06:59 WIB).
 */
export function todayDateWIB(): Date {
  return new Date(`${nowWIB().format("YYYY-MM-DD")}T00:00:00.000Z`);
}

/**
 * Konversi string YYYY-MM-DD menjadi Date UTC murni (00:00:00Z) untuk filter kolom `@db.Date`.
 */
export function parseDateOnlyUTC(ymd: string): Date {
  const trimmed = ymd.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00.000Z`);
  }
  const clean = dayjs(trimmed).tz(TZ_WIB).format("YYYY-MM-DD");
  return new Date(`${clean}T00:00:00.000Z`);
}

/** Pembulatan nilai uang 2 desimal (menghindari artefak floating-point). */
export function toMoney(nominal: unknown): number {
  const n = typeof nominal === "string" ? parseFloat(nominal) : Number(nominal ?? 0);
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 100) / 100;
}

/** Format rupiah, mis. 463000 → "Rp 463.000". */
export function formatRupiah(nominal: number | string): string {
  const n = typeof nominal === "string" ? parseFloat(nominal) : nominal;
  return "Rp " + new Intl.NumberFormat("id-ID").format(Math.round(n));
}
