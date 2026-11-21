// -------------------------------------------------------------
//  Sentral aturan bisnis Armada (Servis & Efisiensi BBM)
//  Satu sumber kebenaran untuk seluruh modul (Kendaraan, Perjalanan,
//  Verifikasi, Dashboard, Analitik, dan PDF).
// -------------------------------------------------------------

export const BATAS_SERVIS_KM = 100;
export const BATAS_PERINGATAN_SERVIS_KM = 500;
export const BATAS_EFISIENSI_BBM = 0.8; // < 80% standar = indikasi boros / anomali

export function hitungSisaKmServis(k: {
  kmServisTerakhir: number;
  intervalServisKm: number;
  odometerSaatIni: number;
}): number {
  return k.kmServisTerakhir + k.intervalServisKm - k.odometerSaatIni;
}

export function statusArmadaBerdasarkanServis(k: {
  kmServisTerakhir: number;
  intervalServisKm: number;
  odometerSaatIni: number;
}): "TERSEDIA" | "PERLU_SERVIS" {
  return hitungSisaKmServis(k) <= BATAS_SERVIS_KM ? "PERLU_SERVIS" : "TERSEDIA";
}

export function evaluasiEfisiensiBbm(
  kmTempuh: number,
  liter: number,
  standarKmPerLiter: number
): { rasio: number | null; anomali: boolean } {
  const rasio = liter > 0 ? kmTempuh / liter : null;
  const anomali =
    rasio !== null &&
    standarKmPerLiter > 0 &&
    rasio < standarKmPerLiter * BATAS_EFISIENSI_BBM;
  return { rasio, anomali };
}
