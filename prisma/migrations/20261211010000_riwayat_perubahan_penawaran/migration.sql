-- CreateTable riwayat_perubahan_penawaran
CREATE TABLE IF NOT EXISTS "riwayat_perubahan_penawaran" (
  "id" TEXT NOT NULL,
  "penawaran_id" TEXT NOT NULL,
  "sumber" VARCHAR(30) NOT NULL,
  "nomor_kunjungan" VARCHAR(30),
  "nama_barang" VARCHAR(160) NOT NULL,
  "satuan" VARCHAR(30) NOT NULL,
  "qty" DOUBLE PRECISION NOT NULL,
  "harga_pdf_sebelum" DECIMAL(12, 2) NOT NULL,
  "harga_pdf_sesudah" DECIMAL(12, 2) NOT NULL,
  "harga_non_crn_sebelum" DECIMAL(12, 2) NOT NULL,
  "harga_non_crn_sesudah" DECIMAL(12, 2) NOT NULL,
  "crn_sebelum" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "crn_sesudah" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "markup_persen_sebelum" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "markup_persen_sesudah" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "diubah_oleh_nama" VARCHAR(100) NOT NULL,
  "catatan" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "riwayat_perubahan_penawaran_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "riwayat_perubahan_penawaran_penawaran_id_idx"
  ON "riwayat_perubahan_penawaran"("penawaran_id");

CREATE INDEX IF NOT EXISTS "riwayat_perubahan_penawaran_created_at_idx"
  ON "riwayat_perubahan_penawaran"("created_at");

DO $$
BEGIN
  ALTER TABLE "riwayat_perubahan_penawaran"
    ADD CONSTRAINT "riwayat_perubahan_penawaran_penawaran_id_fkey"
    FOREIGN KEY ("penawaran_id") REFERENCES "surat_penawaran"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
