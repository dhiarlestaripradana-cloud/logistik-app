-- Multi-Cabang Dinamis (Master Cabang) & Role Admin Kustom Dinamis
-- 100% aman untuk database VPS yang sudah berjalan:
--  - Otomatis membuat cabang default Bekasi (BKS) & Solo (SLO)
--  - Seluruh transaksi lama otomatis dikaitkan ke cabang Bekasi (0 data hilang)

-- 1. Tambah nilai 'ADMIN' ke enum Role
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ADMIN';

-- 2. Tabel Master Cabang
CREATE TABLE IF NOT EXISTS "cabang" (
  "id" TEXT NOT NULL,
  "kode" VARCHAR(20) NOT NULL,
  "nama" VARCHAR(80) NOT NULL,
  "alamat" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "cabang_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "cabang_kode_key" ON "cabang"("kode");
CREATE UNIQUE INDEX IF NOT EXISTS "cabang_nama_key" ON "cabang"("nama");
CREATE INDEX IF NOT EXISTS "cabang_is_active_idx" ON "cabang"("is_active");

-- Seed cabang awal: Bekasi (pusat/default) & Solo
INSERT INTO "cabang" ("id", "kode", "nama", "alamat", "is_active", "created_at", "updated_at")
VALUES
  ('00000000-0000-4000-8000-000000000001', 'BKS', 'Bekasi', 'Kantor Pusat Bekasi', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('00000000-0000-4000-8000-000000000002', 'SLO', 'Solo', 'Cabang Solo', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("kode") DO NOTHING;

-- 3. Tabel Profil Admin Dinamis (Biodata + NIK + Nama Role Kustom + Daftar Fitur)
CREATE TABLE IF NOT EXISTS "admin_profiles" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "nama_role" VARCHAR(80) NOT NULL,
  "nik" VARCHAR(25),
  "jenis_kelamin" "JenisKelamin",
  "tempat_lahir" VARCHAR(100),
  "tanggal_lahir" DATE,
  "alamat" TEXT,
  "allowed_menus" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],

  CONSTRAINT "admin_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "admin_profiles_user_id_key" ON "admin_profiles"("user_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'admin_profiles_user_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "admin_profiles"
      ADD CONSTRAINT "admin_profiles_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Tambah cabang_id pada users, perjalanan, arus_kas, operasional_lain, surat_jalan_eksternal
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "cabang_id" TEXT;
ALTER TABLE "perjalanan" ADD COLUMN IF NOT EXISTS "cabang_id" TEXT;
ALTER TABLE "arus_kas" ADD COLUMN IF NOT EXISTS "cabang_id" TEXT;
ALTER TABLE "operasional_lain" ADD COLUMN IF NOT EXISTS "cabang_id" TEXT;
ALTER TABLE "surat_jalan_eksternal" ADD COLUMN IF NOT EXISTS "cabang_id" TEXT;

CREATE INDEX IF NOT EXISTS "users_cabang_id_idx" ON "users"("cabang_id");
CREATE INDEX IF NOT EXISTS "perjalanan_cabang_id_idx" ON "perjalanan"("cabang_id");
CREATE INDEX IF NOT EXISTS "arus_kas_cabang_id_idx" ON "arus_kas"("cabang_id");
CREATE INDEX IF NOT EXISTS "operasional_lain_cabang_id_idx" ON "operasional_lain"("cabang_id");
CREATE INDEX IF NOT EXISTS "surat_jalan_eksternal_cabang_id_idx" ON "surat_jalan_eksternal"("cabang_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_cabang_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "users"
      ADD CONSTRAINT "users_cabang_id_fkey"
      FOREIGN KEY ("cabang_id") REFERENCES "cabang"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'perjalanan_cabang_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "perjalanan"
      ADD CONSTRAINT "perjalanan_cabang_id_fkey"
      FOREIGN KEY ("cabang_id") REFERENCES "cabang"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'arus_kas_cabang_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "arus_kas"
      ADD CONSTRAINT "arus_kas_cabang_id_fkey"
      FOREIGN KEY ("cabang_id") REFERENCES "cabang"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'operasional_lain_cabang_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "operasional_lain"
      ADD CONSTRAINT "operasional_lain_cabang_id_fkey"
      FOREIGN KEY ("cabang_id") REFERENCES "cabang"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'surat_jalan_eksternal_cabang_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "surat_jalan_eksternal"
      ADD CONSTRAINT "surat_jalan_eksternal_cabang_id_fkey"
      FOREIGN KEY ("cabang_id") REFERENCES "cabang"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- 5. Backfill seluruh transaksi lama yang belum punya cabang ke cabang Bekasi (BKS)
UPDATE "perjalanan"
SET "cabang_id" = (SELECT "id" FROM "cabang" WHERE "kode" = 'BKS' LIMIT 1)
WHERE "cabang_id" IS NULL;

UPDATE "arus_kas"
SET "cabang_id" = (SELECT "id" FROM "cabang" WHERE "kode" = 'BKS' LIMIT 1)
WHERE "cabang_id" IS NULL;

UPDATE "operasional_lain"
SET "cabang_id" = (SELECT "id" FROM "cabang" WHERE "kode" = 'BKS' LIMIT 1)
WHERE "cabang_id" IS NULL;

UPDATE "surat_jalan_eksternal"
SET "cabang_id" = (SELECT "id" FROM "cabang" WHERE "kode" = 'BKS' LIMIT 1)
WHERE "cabang_id" IS NULL;
