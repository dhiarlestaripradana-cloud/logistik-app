-- Upgrade B2B ERP: Rename bahan_mentah -> bahan_murni, add is_active, add nama_sales & pic_customer

-- 1. Rename table bahan_mentah to bahan_murni if bahan_mentah exists
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_name = 'bahan_mentah'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_name = 'bahan_murni'
  ) THEN
    ALTER TABLE "bahan_mentah" RENAME TO "bahan_murni";
    ALTER INDEX IF EXISTS "bahan_mentah_pkey" RENAME TO "bahan_murni_pkey";
    ALTER INDEX IF EXISTS "bahan_mentah_kode_bahan_key" RENAME TO "bahan_murni_kode_bahan_key";
  END IF;
END $$;

-- 2. Add is_active to bahan_murni and produk_mixing
ALTER TABLE "bahan_murni"
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "bahan_murni_is_active_idx" ON "bahan_murni"("is_active");

ALTER TABLE "produk_mixing"
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS "produk_mixing_is_active_idx" ON "produk_mixing"("is_active");

-- 3. Add nama_sales and pic_customer to surat_penawaran
ALTER TABLE "surat_penawaran"
  ADD COLUMN IF NOT EXISTS "nama_sales" TEXT,
  ADD COLUMN IF NOT EXISTS "pic_customer" TEXT;

-- 4. Rename bahan_mentah_id -> bahan_murni_id on penawaran_item if needed
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'penawaran_item' AND column_name = 'bahan_mentah_id'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'penawaran_item' AND column_name = 'bahan_murni_id'
  ) THEN
    ALTER TABLE "penawaran_item" RENAME COLUMN "bahan_mentah_id" TO "bahan_murni_id";
    ALTER INDEX IF EXISTS "penawaran_item_bahan_mentah_id_idx" RENAME TO "penawaran_item_bahan_murni_id_idx";
  END IF;
END $$;
