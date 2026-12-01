-- Pengaturan Katalog Harga Resmi (Lock Global Margin & PPN dari Super Admin ke Admin Penawaran)

CREATE TABLE IF NOT EXISTS "pengaturan_katalog" (
  "id" VARCHAR(30) NOT NULL DEFAULT 'default',
  "global_margin_persen" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "ppn_persen" DOUBLE PRECISION NOT NULL DEFAULT 11,
  "updated_by_nama" VARCHAR(100),
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "pengaturan_katalog_pkey" PRIMARY KEY ("id")
);

INSERT INTO "pengaturan_katalog" ("id", "global_margin_persen", "ppn_persen", "updated_by_nama", "updated_at")
VALUES ('default', 10, 11, NULL, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
