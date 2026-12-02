-- Dukungan Master Supplier pada Tujuan Perjalanan (Surat Jalan Internal / Multi-Drop)
-- Aman 100% untuk data eksisting: semua row lama tetap memegang customer_id yang valid.

ALTER TABLE "tujuan_perjalanan"
  ALTER COLUMN "customer_id" DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS "supplier_id" TEXT;

CREATE INDEX IF NOT EXISTS "tujuan_perjalanan_supplier_id_idx"
  ON "tujuan_perjalanan"("supplier_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tujuan_perjalanan_supplier_id_fkey'
  ) THEN
    ALTER TABLE "tujuan_perjalanan"
      ADD CONSTRAINT "tujuan_perjalanan_supplier_id_fkey"
      FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tujuan_perjalanan_xor_target_chk'
  ) THEN
    ALTER TABLE "tujuan_perjalanan"
      ADD CONSTRAINT "tujuan_perjalanan_xor_target_chk"
      CHECK (
        ("customer_id" IS NOT NULL AND "supplier_id" IS NULL)
        OR ("customer_id" IS NULL AND "supplier_id" IS NOT NULL)
      );
  END IF;
END $$;
