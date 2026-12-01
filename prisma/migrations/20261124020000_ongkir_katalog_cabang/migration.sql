-- Tambahan Ongkir Katalog Harga per Cabang (Rp/Satuan) & Jejak Cabang Harga di Surat Penawaran

ALTER TABLE "cabang"
  ADD COLUMN IF NOT EXISTS "tambahan_ongkir_per_satuan" DECIMAL(12, 2) NOT NULL DEFAULT 0;

ALTER TABLE "surat_penawaran"
  ADD COLUMN IF NOT EXISTS "cabang_harga_id" TEXT;

CREATE INDEX IF NOT EXISTS "surat_penawaran_cabang_harga_id_idx"
  ON "surat_penawaran"("cabang_harga_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'surat_penawaran_cabang_harga_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "surat_penawaran"
      ADD CONSTRAINT "surat_penawaran_cabang_harga_id_fkey"
      FOREIGN KEY ("cabang_harga_id") REFERENCES "cabang"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "penawaran_item"
  ADD COLUMN IF NOT EXISTS "ongkir_per_satuan" DECIMAL(12, 2) NOT NULL DEFAULT 0;
