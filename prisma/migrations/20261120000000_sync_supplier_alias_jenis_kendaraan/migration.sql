-- Sinkronisasi skema produksi:
-- 1. Enum JenisKendaraan & kolom kendaraan.jenis_kendaraan
-- 2. Tabel suppliers (Master Supplier)
-- 3. Kolom bahan_murni.supplier_id + index + FK
-- 4. Tabel riwayat_harga_bahan + index + FK
-- 5. Kolom penawaran_item.nama_alias
-- Seluruh perintah dibuat idempoten agar aman dijalankan baik pada DB baru (VPS)
-- maupun DB yang sebelumnya sudah disinkronkan via `prisma db push`.

-- 1. Enum JenisKendaraan & kolom jenis_kendaraan pada tabel kendaraan
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'JenisKendaraan'
      AND typnamespace = current_schema()::regnamespace
  ) THEN
    CREATE TYPE "JenisKendaraan" AS ENUM ('MOBIL_TRUK', 'SEPEDA_MOTOR');
  END IF;
END $$;

ALTER TABLE "kendaraan"
  ADD COLUMN IF NOT EXISTS "jenis_kendaraan" "JenisKendaraan" NOT NULL DEFAULT 'MOBIL_TRUK';

-- 2. Tabel Master Supplier (suppliers)
CREATE TABLE IF NOT EXISTS "suppliers" (
  "id" TEXT NOT NULL,
  "nama_pt" TEXT NOT NULL,
  "pic" TEXT,
  "kontak" TEXT,
  "alamat" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- 3. Kolom supplier_id pada bahan_murni + index + foreign key
ALTER TABLE "bahan_murni"
  ADD COLUMN IF NOT EXISTS "supplier_id" TEXT;

CREATE INDEX IF NOT EXISTS "bahan_murni_supplier_id_idx"
  ON "bahan_murni"("supplier_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bahan_murni_supplier_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "bahan_murni"
      ADD CONSTRAINT "bahan_murni_supplier_id_fkey"
      FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Tabel Riwayat Harga Bahan (riwayat_harga_bahan) + indexes + foreign keys
CREATE TABLE IF NOT EXISTS "riwayat_harga_bahan" (
  "id" TEXT NOT NULL,
  "bahan_murni_id" TEXT NOT NULL,
  "harga_lama" DECIMAL(12,2) NOT NULL,
  "supplier_id_lama" TEXT,
  "tanggal_perubahan" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "riwayat_harga_bahan_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "riwayat_harga_bahan_bahan_murni_id_idx"
  ON "riwayat_harga_bahan"("bahan_murni_id");

CREATE INDEX IF NOT EXISTS "riwayat_harga_bahan_supplier_id_lama_idx"
  ON "riwayat_harga_bahan"("supplier_id_lama");

CREATE INDEX IF NOT EXISTS "riwayat_harga_bahan_tanggal_perubahan_idx"
  ON "riwayat_harga_bahan"("tanggal_perubahan");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'riwayat_harga_bahan_bahan_murni_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "riwayat_harga_bahan"
      ADD CONSTRAINT "riwayat_harga_bahan_bahan_murni_id_fkey"
      FOREIGN KEY ("bahan_murni_id") REFERENCES "bahan_murni"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'riwayat_harga_bahan_supplier_id_lama_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "riwayat_harga_bahan"
      ADD CONSTRAINT "riwayat_harga_bahan_supplier_id_lama_fkey"
      FOREIGN KEY ("supplier_id_lama") REFERENCES "suppliers"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 5. Kolom nama_alias pada penawaran_item
ALTER TABLE "penawaran_item"
  ADD COLUMN IF NOT EXISTS "nama_alias" TEXT;

-- 6. Sinkronisasi nama constraint FK lama bahan_mentah_id -> bahan_murni_id
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'penawaran_item_bahan_mentah_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'penawaran_item_bahan_murni_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "penawaran_item"
      RENAME CONSTRAINT "penawaran_item_bahan_mentah_id_fkey"
      TO "penawaran_item_bahan_murni_id_fkey";
  END IF;
END $$;
