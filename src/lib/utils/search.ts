// =====================================================================
//  Helper pencarian pintar tanggal & teks untuk DataTable / Query.
//  Mendukung format tanggal Indonesia maupun ISO di search bar:
//   - "2026-11-20"
//   - "20/11/2026", "20-11-2026", "20/11/26", "20-11-26"
//   - "20 Nov 2026", "20 November 2026", "20 Agu 2026", "20 Okt 2026"
//   - Parsial: "20/11", "20-11", "20 Nov", "Nov 2026", "11/2026", "2026-11"
//   - Rentang: "<tgl1> s/d <tgl2>", "<tgl1> - <tgl2>", "<tgl1> to <tgl2>"
// =====================================================================

const BULAN_MAP: Record<string, string> = {
  jan: "01",
  januari: "01",
  january: "01",
  feb: "02",
  februari: "02",
  february: "02",
  mar: "03",
  maret: "03",
  march: "03",
  apr: "04",
  april: "04",
  mei: "05",
  may: "05",
  jun: "06",
  juni: "06",
  june: "06",
  jul: "07",
  juli: "07",
  july: "07",
  agu: "08",
  agt: "08",
  ags: "08",
  aug: "08",
  agustus: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  okt: "10",
  oct: "10",
  oktober: "10",
  october: "10",
  nov: "11",
  november: "11",
  des: "12",
  dec: "12",
  desember: "12",
  december: "12",
};

const BULAN_SHORT_ID = [
  "",
  "jan",
  "feb",
  "mar",
  "apr",
  "mei",
  "jun",
  "jul",
  "agu",
  "sep",
  "okt",
  "nov",
  "des",
];

const BULAN_LONG_ID = [
  "",
  "januari",
  "februari",
  "maret",
  "april",
  "mei",
  "juni",
  "juli",
  "agustus",
  "september",
  "oktober",
  "november",
  "desember",
];

function validYmd(yyyy: number, mm: number, dd: number): string | null {
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const y = String(yyyy).padStart(4, "0");
  const m = String(mm).padStart(2, "0");
  const d = String(dd).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parsing satu token tanggal lengkap menjadi "YYYY-MM-DD" atau null. */
export function parseDateTokenToYMD(token: string): string | null {
  const t = token.trim().replace(/\s+/g, " ");
  if (!t) return null;

  // 1. ISO: YYYY-MM-DD atau YYYY/MM/DD
  const iso = t.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (iso) {
    return validYmd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  // 2. DMY 4-digit tahun: DD/MM/YYYY atau DD-MM-YYYY atau DD.MM.YYYY
  const dmy4 = t.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (dmy4) {
    return validYmd(Number(dmy4[3]), Number(dmy4[2]), Number(dmy4[1]));
  }

  // 3. DMY 2-digit tahun: DD/MM/YY atau DD-MM-YY
  const dmy2 = t.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})$/);
  if (dmy2) {
    return validYmd(2000 + Number(dmy2[3]), Number(dmy2[2]), Number(dmy2[1]));
  }

  // 4. Nama bulan: "20 Nov 2026", "20 November 2026", "20-Nov-2026"
  const dMonY = t.match(/^(\d{1,2})[\s\-\/]+([a-zA-Z]+)[\s\-\/]+(\d{2,4})$/);
  if (dMonY) {
    const mm = BULAN_MAP[dMonY[2].toLowerCase()];
    if (mm) {
      const yr =
        dMonY[3].length === 2 ? 2000 + Number(dMonY[3]) : Number(dMonY[3]);
      return validYmd(yr, Number(mm), Number(dMonY[1]));
    }
  }

  return null;
}

/** Parsing rentang tanggal dari string pencarian (mengembalikan [startYmd, endYmd] atau null). */
export function parseDateRangeYMD(
  rawSearch: string
): { startYmd: string; endYmd: string } | null {
  const q = rawSearch.trim();
  if (!q) return null;

  // Pola rentang dengan pemisah eksplisit (s/d, sd, sampai, to, .., spasi-dash-spasi, en/em-dash)
  const rangeParts = q.split(
    /\s*(?:\bs\/d\b|\bsd\b|\bsampai\b|\bto\b|\.\.|\s-\s|—|–)\s*/i
  );
  if (rangeParts.length === 2) {
    const d1 = parseDateTokenToYMD(rangeParts[0]);
    const d2 = parseDateTokenToYMD(rangeParts[1]);
    if (d1 && d2) {
      const [startYmd, endYmd] = d1 <= d2 ? [d1, d2] : [d2, d1];
      return { startYmd, endYmd };
    }
  }

  // Pola 2 tanggal ISO/DMY dipisah tanda '-' tanpa spasi:
  // "2026-11-20-2026-11-26" atau "20/11/2026-26/11/2026"
  const compactIso = q.match(
    /^(\d{4}-\d{1,2}-\d{1,2})\s*-\s*(\d{4}-\d{1,2}-\d{1,2})$/
  );
  if (compactIso) {
    const d1 = parseDateTokenToYMD(compactIso[1]);
    const d2 = parseDateTokenToYMD(compactIso[2]);
    if (d1 && d2) {
      const [startYmd, endYmd] = d1 <= d2 ? [d1, d2] : [d2, d1];
      return { startYmd, endYmd };
    }
  }

  const compactSlash = q.match(
    /^(\d{1,2}\/\d{1,2}\/\d{2,4})\s*-\s*(\d{1,2}\/\d{1,2}\/\d{2,4})$/
  );
  if (compactSlash) {
    const d1 = parseDateTokenToYMD(compactSlash[1]);
    const d2 = parseDateTokenToYMD(compactSlash[2]);
    if (d1 && d2) {
      const [startYmd, endYmd] = d1 <= d2 ? [d1, d2] : [d2, d1];
      return { startYmd, endYmd };
    }
  }

  // Tanggal tunggal lengkap
  const single = parseDateTokenToYMD(q);
  if (single) {
    return { startYmd: single, endYmd: single };
  }

  return null;
}

/** Parsing token hari+bulan tanpa tahun ("24 november", "24 nov", "24/11", "24-11") -> "MM-DD". */
function parseMonthDayToken(token: string): string | null {
  const t = token.trim().replace(/\s+/g, " ");
  if (!t) return null;

  // "24 november", "24 nov", "24-nov"
  const dMon = t.match(/^(\d{1,2})[\s\-\/]+([a-zA-Z]+)$/);
  if (dMon) {
    const dd = Number(dMon[1]);
    const mm = BULAN_MAP[dMon[2].toLowerCase()];
    if (mm && dd >= 1 && dd <= 31) {
      return `${mm}-${String(dd).padStart(2, "0")}`;
    }
  }

  // "24/11" atau "24-11"
  const dm = t.match(/^(\d{1,2})[\/\-\.](\d{1,2})$/);
  if (dm) {
    const dd = Number(dm[1]);
    const mm = Number(dm[2]);
    if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12) {
      return `${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  return null;
}

/** Parsing token bulan+tahun tanpa hari ("november 2026", "nov 2026", "11/2026", "2026-11") -> "YYYY-MM". */
function parseYearMonthToken(token: string): string | null {
  const t = token.trim().replace(/\s+/g, " ");
  if (!t) return null;

  // "november 2026", "nov 2026", "nov-2026"
  const monY = t.match(/^([a-zA-Z]+)[\s\-\/]+(\d{4})$/);
  if (monY) {
    const mm = BULAN_MAP[monY[1].toLowerCase()];
    if (mm) return `${monY[2]}-${mm}`;
  }

  // "11/2026" atau "11-2026"
  const my = t.match(/^(\d{1,2})[\/\-\.](\d{4})$/);
  if (my) {
    const mm = Number(my[1]);
    if (mm >= 1 && mm <= 12) return `${my[2]}-${String(mm).padStart(2, "0")}`;
  }

  // "2026-11" atau "2026/11"
  const ym = t.match(/^(\d{4})[\/\-](\d{1,2})$/);
  if (ym) {
    const mm = Number(ym[2]);
    if (mm >= 1 && mm <= 12) return `${ym[1]}-${String(mm).padStart(2, "0")}`;
  }

  return null;
}

/**
 * Pencocokan ketat khusus kolom tanggal:
 * - Mengembalikan `true`/`false` jika input adalah pola tanggal (lengkap, rentang,
 *   hari+bulan tanpa tahun seperti "24 november" / "24/11", atau bulan+tahun seperti "nov 2026").
 * - Mengembalikan `null` jika input BUKAN pola tanggal, agar pemanggil lanjut ke pencarian teks biasa.
 */
export function matchDateQueryStrict(
  rawSearch: string,
  rowYmd: string
): boolean | null {
  const q = rawSearch.trim();
  if (!q) return null;

  // 1. Tanggal lengkap / rentang tanggal lengkap (dengan tahun)
  const fullRange = parseDateRangeYMD(q);
  if (fullRange) {
    return rowYmd >= fullRange.startYmd && rowYmd <= fullRange.endYmd;
  }

  // 2. Rentang hari+bulan tanpa tahun (mis. "20 nov - 24 nov", "20/11 s/d 24/11")
  const mdParts = q.split(
    /\s*(?:\bs\/d\b|\bsd\b|\bsampai\b|\bto\b|\.\.|\s-\s|—|–)\s*/i
  );
  if (mdParts.length === 2) {
    const md1 = parseMonthDayToken(mdParts[0]);
    const md2 = parseMonthDayToken(mdParts[1]);
    if (md1 && md2) {
      const [startMd, endMd] = md1 <= md2 ? [md1, md2] : [md2, md1];
      const rowMd = rowYmd.slice(5); // "MM-DD"
      return rowMd >= startMd && rowMd <= endMd;
    }
  }

  // 3. Hari+bulan tunggal tanpa tahun (mis. "24 november", "24 nov", "24/11", "24-11")
  const singleMd = parseMonthDayToken(q);
  if (singleMd) {
    return rowYmd.slice(5) === singleMd;
  }

  // 4. Bulan+tahun tanpa hari (mis. "november 2026", "nov 2026", "11/2026", "2026-11")
  const singleYm = parseYearMonthToken(q);
  if (singleYm) {
    return rowYmd.slice(0, 7) === singleYm;
  }

  return null;
}

/**
 * Menghasilkan semua variasi penulisan tanggal untuk pencocokan teks parsial
 * (mis. "2026-11-20" → "2026-11-20 20/11/2026 20-11-2026 20/11/26 20-11-26 20 nov 2026 20 november 2026 20 nov nov 2026 11/2026 2026-11").
 */
export function buildDateSearchHaystack(
  ymd: string,
  formattedLabel?: string
): string {
  const parts: string[] = [];
  if (ymd) parts.push(ymd);
  if (formattedLabel) parts.push(formattedLabel);

  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const yyyy = m[1];
    const yy = yyyy.slice(-2);
    const mm = m[2];
    const mInt = Number(mm);
    const dd = m[3];
    const dInt = Number(dd);
    const monShort = BULAN_SHORT_ID[mInt] ?? "";
    const monLong = BULAN_LONG_ID[mInt] ?? "";

    parts.push(
      `${dd}/${mm}/${yyyy}`,
      `${dInt}/${mInt}/${yyyy}`,
      `${dd}-${mm}-${yyyy}`,
      `${dInt}-${mInt}-${yyyy}`,
      `${dd}/${mm}/${yy}`,
      `${dd}-${mm}-${yy}`,
      `${dd}/${mm}`,
      `${dInt}/${mInt}`,
      `${dd}-${mm}`,
      `${mm}/${yyyy}`,
      `${mm}-${yyyy}`,
      `${yyyy}-${mm}`,
      `${dInt} ${monShort} ${yyyy}`,
      `${dd} ${monShort} ${yyyy}`,
      `${dInt} ${monLong} ${yyyy}`,
      `${dd} ${monLong} ${yyyy}`,
      `${dInt} ${monShort}`,
      `${monShort} ${yyyy}`,
      `${monLong} ${yyyy}`
    );
  }

  return parts.join(" ").toLowerCase();
}

/**
 * Pencocokan multi-kata case-insensitive (setiap kata yang diketik user harus muncul di haystack).
 * Juga mengizinkan pencocokan plat tanpa spasi (mis. "B9101" cocok dengan "B 9101 KLG").
 */
export function matchTokens(rawQuery: string, haystack: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const hayLower = haystack.toLowerCase();
  if (hayLower.includes(q)) return true;

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.every((t) => hayLower.includes(t))) return true;

  // Fallback tanpa spasi (berguna untuk plat nomor mis. "B9101" vs "B 9101 KLG")
  const compactHay = hayLower.replace(/\s+/g, "");
  const compactQ = q.replace(/\s+/g, "");
  return compactQ.length >= 2 && compactHay.includes(compactQ);
}
