-- Pengajuan Batal Kunjungan Sales (Visit / Trial / Penawaran) + Foto Bukti + Verifikasi Super Admin

ALTER TYPE "StatusKunjunganSales" ADD VALUE IF NOT EXISTS 'MENUNGGU_VERIFIKASI_BATAL';

ALTER TABLE "kunjungan_sales"
  ADD COLUMN IF NOT EXISTS "alasan_batal" TEXT,
  ADD COLUMN IF NOT EXISTS "foto_bukti_batal_url" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "diajukan_batal_at" TIMESTAMPTZ(6);
