-- CreateTable riwayat_edit_kas
CREATE TABLE IF NOT EXISTS "riwayat_edit_kas" (
  "id" TEXT NOT NULL,
  "arus_kas_id" TEXT NOT NULL,
  "sumber" VARCHAR(20) NOT NULL,
  "alasan_edit" TEXT NOT NULL,
  "ringkasan_perubahan" TEXT NOT NULL,
  "nominal_sebelum" DECIMAL(14, 2) NOT NULL,
  "nominal_sesudah" DECIMAL(14, 2) NOT NULL,
  "metode_kas_sebelum" "MetodeKas" NOT NULL,
  "metode_kas_sesudah" "MetodeKas" NOT NULL,
  "tipe_sebelum" "TipeKas" NOT NULL,
  "tipe_sesudah" "TipeKas" NOT NULL,
  "edited_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "riwayat_edit_kas_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "riwayat_edit_kas_arus_kas_id_created_at_idx"
  ON "riwayat_edit_kas"("arus_kas_id", "created_at");

DO $$
BEGIN
  ALTER TABLE "riwayat_edit_kas"
    ADD CONSTRAINT "riwayat_edit_kas_arus_kas_id_fkey"
    FOREIGN KEY ("arus_kas_id") REFERENCES "arus_kas"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "riwayat_edit_kas"
    ADD CONSTRAINT "riwayat_edit_kas_edited_by_id_fkey"
    FOREIGN KEY ("edited_by_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
