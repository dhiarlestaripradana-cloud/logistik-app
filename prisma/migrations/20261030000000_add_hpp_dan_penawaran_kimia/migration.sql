-- CreateTable
CREATE TABLE "bahan_mentah" (
    "id" TEXT NOT NULL,
    "kode_bahan" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "satuan" TEXT NOT NULL,
    "harga_supplier" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "bahan_mentah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produk_mixing" (
    "id" TEXT NOT NULL,
    "kode_produk" TEXT NOT NULL,
    "nama_produk" TEXT NOT NULL,
    "target_volume" DOUBLE PRECISION NOT NULL,
    "satuan_target" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "produk_mixing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "komponen_mixing" (
    "id" TEXT NOT NULL,
    "produk_id" TEXT NOT NULL,
    "bahan_id" TEXT NOT NULL,
    "takaran" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "komponen_mixing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surat_penawaran" (
    "id" TEXT NOT NULL,
    "nomor_surat" TEXT NOT NULL,
    "nama_customer" TEXT NOT NULL,
    "pajak_persen" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tanggal" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "catatan" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "surat_penawaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "penawaran_item" (
    "id" TEXT NOT NULL,
    "penawaran_id" TEXT NOT NULL,
    "produk_id" TEXT,
    "bahan_mentah_id" TEXT,
    "qty" DOUBLE PRECISION NOT NULL,
    "hpp_snapshot" DECIMAL(12,2) NOT NULL,
    "markup_persen" DOUBLE PRECISION NOT NULL,
    "kemasan_dari_kita" BOOLEAN NOT NULL DEFAULT false,
    "biaya_kemasan" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "harga_jual_final" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "penawaran_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bahan_mentah_kode_bahan_key" ON "bahan_mentah"("kode_bahan");

-- CreateIndex
CREATE UNIQUE INDEX "produk_mixing_kode_produk_key" ON "produk_mixing"("kode_produk");

-- CreateIndex
CREATE INDEX "komponen_mixing_produk_id_idx" ON "komponen_mixing"("produk_id");

-- CreateIndex
CREATE INDEX "komponen_mixing_bahan_id_idx" ON "komponen_mixing"("bahan_id");

-- CreateIndex
CREATE UNIQUE INDEX "komponen_mixing_produk_id_bahan_id_key" ON "komponen_mixing"("produk_id", "bahan_id");

-- CreateIndex
CREATE UNIQUE INDEX "surat_penawaran_nomor_surat_key" ON "surat_penawaran"("nomor_surat");

-- CreateIndex
CREATE INDEX "surat_penawaran_status_idx" ON "surat_penawaran"("status");

-- CreateIndex
CREATE INDEX "surat_penawaran_tanggal_idx" ON "surat_penawaran"("tanggal");

-- CreateIndex
CREATE INDEX "penawaran_item_penawaran_id_idx" ON "penawaran_item"("penawaran_id");

-- CreateIndex
CREATE INDEX "penawaran_item_produk_id_idx" ON "penawaran_item"("produk_id");

-- CreateIndex
CREATE INDEX "penawaran_item_bahan_mentah_id_idx" ON "penawaran_item"("bahan_mentah_id");

-- AddForeignKey
ALTER TABLE "komponen_mixing" ADD CONSTRAINT "komponen_mixing_produk_id_fkey" FOREIGN KEY ("produk_id") REFERENCES "produk_mixing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "komponen_mixing" ADD CONSTRAINT "komponen_mixing_bahan_id_fkey" FOREIGN KEY ("bahan_id") REFERENCES "bahan_mentah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penawaran_item" ADD CONSTRAINT "penawaran_item_penawaran_id_fkey" FOREIGN KEY ("penawaran_id") REFERENCES "surat_penawaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penawaran_item" ADD CONSTRAINT "penawaran_item_produk_id_fkey" FOREIGN KEY ("produk_id") REFERENCES "produk_mixing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "penawaran_item" ADD CONSTRAINT "penawaran_item_bahan_mentah_id_fkey" FOREIGN KEY ("bahan_mentah_id") REFERENCES "bahan_mentah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
