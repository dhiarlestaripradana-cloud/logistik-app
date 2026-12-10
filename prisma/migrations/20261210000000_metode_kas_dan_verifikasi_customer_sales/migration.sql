-- CreateEnum MetodeKas (2 dompet: Tunai & Rekening/Transfer)
DO $$
BEGIN
  CREATE TYPE "MetodeKas" AS ENUM ('TUNAI', 'REKENING');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum StatusVerifikasiCustomer (Pengajuan customer baru oleh Sales -> Verifikasi Super Admin)
DO $$
BEGIN
  CREATE TYPE "StatusVerifikasiCustomer" AS ENUM ('DISETUJUI', 'MENUNGGU_VERIFIKASI', 'DITOLAK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterEnum StatusKunjunganSales
ALTER TYPE "StatusKunjunganSales" ADD VALUE IF NOT EXISTS 'MENUNGGU_VERIFIKASI_CUSTOMER';

-- AlterTable arus_kas (semua data lama otomatis masuk dompet TUNAI)
ALTER TABLE "arus_kas"
  ADD COLUMN IF NOT EXISTS "metode_kas" "MetodeKas" NOT NULL DEFAULT 'TUNAI';

CREATE INDEX IF NOT EXISTS "arus_kas_cabang_id_metode_kas_idx"
  ON "arus_kas"("cabang_id", "metode_kas");

-- AlterTable perjalanan (metode pemberian uang jalan ke driver: TUNAI / REKENING)
ALTER TABLE "perjalanan"
  ADD COLUMN IF NOT EXISTS "metode_uang_jalan" "MetodeKas" NOT NULL DEFAULT 'TUNAI';

-- AlterTable operasional_lain (metode pembayaran operasional kantor: TUNAI / REKENING)
ALTER TABLE "operasional_lain"
  ADD COLUMN IF NOT EXISTS "metode_kas" "MetodeKas" NOT NULL DEFAULT 'TUNAI';

-- AlterTable customers (verifikasi customer baru dari kunjungan dadakan sales)
ALTER TABLE "customers"
  ADD COLUMN IF NOT EXISTS "status_verifikasi" "StatusVerifikasiCustomer" NOT NULL DEFAULT 'DISETUJUI',
  ADD COLUMN IF NOT EXISTS "diajukan_oleh_id" TEXT,
  ADD COLUMN IF NOT EXISTS "verified_by" TEXT,
  ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "catatan_verifikasi" TEXT;

CREATE INDEX IF NOT EXISTS "customers_status_verifikasi_idx"
  ON "customers"("status_verifikasi");

DO $$
BEGIN
  ALTER TABLE "customers"
    ADD CONSTRAINT "customers_diajukan_oleh_id_fkey"
    FOREIGN KEY ("diajukan_oleh_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "customers"
    ADD CONSTRAINT "customers_verified_by_fkey"
    FOREIGN KEY ("verified_by") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
