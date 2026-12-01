-- Modul Sales (Akun Sales + Multi-SIM + Penjadwalan & Kunjungan Sales: Visit, Trial, Penawaran + Verifikasi Nego)
-- 100% terpisah dari Buku Kas & Surat Jalan Driver.

-- 1. Tambah nilai 'SALES' ke enum Role
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SALES';

-- 2. Enum baru untuk Kunjungan Sales
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'KategoriKunjunganSales'
      AND typnamespace = current_schema()::regnamespace
  ) THEN
    CREATE TYPE "KategoriKunjunganSales" AS ENUM ('VISIT', 'TRIAL', 'PENAWARAN');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'StatusKunjunganSales'
      AND typnamespace = current_schema()::regnamespace
  ) THEN
    CREATE TYPE "StatusKunjunganSales" AS ENUM (
      'TERJADWAL',
      'SELESAI',
      'MENUNGGU_VERIFIKASI_NEGO',
      'NEGO_DISETUJUI',
      'NEGO_DITOLAK',
      'DIBATALKAN'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'SumberJadwalSales'
      AND typnamespace = current_schema()::regnamespace
  ) THEN
    CREATE TYPE "SumberJadwalSales" AS ENUM ('KANTOR', 'DADAKAN');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type
    WHERE typname = 'HasilPenawaranSales'
      AND typnamespace = current_schema()::regnamespace
  ) THEN
    CREATE TYPE "HasilPenawaranSales" AS ENUM ('LANGSUNG_ACC', 'ADA_NEGO');
  END IF;
END $$;

-- 3. Tabel Profil Sales & Multi-SIM (identik dengan Driver)
CREATE TABLE IF NOT EXISTS "sales_profiles" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "jenis_kelamin" "JenisKelamin",
  "tempat_lahir" VARCHAR(100),
  "tanggal_lahir" DATE,
  "alamat" TEXT,

  CONSTRAINT "sales_profiles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "sales_profiles_user_id_key" ON "sales_profiles"("user_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sales_profiles_user_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "sales_profiles"
      ADD CONSTRAINT "sales_profiles_user_id_fkey"
      FOREIGN KEY ("user_id") REFERENCES "users"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "sim_sales" (
  "id" TEXT NOT NULL,
  "sales_profile_id" TEXT NOT NULL,
  "no_sim" VARCHAR(30) NOT NULL,
  "jenis_sim" "JenisSim" NOT NULL,
  "masa_berlaku_sim" DATE NOT NULL,

  CONSTRAINT "sim_sales_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "sim_sales_sales_profile_id_idx" ON "sim_sales"("sales_profile_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'sim_sales_sales_profile_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "sim_sales"
      ADD CONSTRAINT "sim_sales_sales_profile_id_fkey"
      FOREIGN KEY ("sales_profile_id") REFERENCES "sales_profiles"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- 4. Tabel Kunjungan Sales
CREATE TABLE IF NOT EXISTS "kunjungan_sales" (
  "id" TEXT NOT NULL,
  "nomor_kunjungan" VARCHAR(30) NOT NULL,
  "sales_id" TEXT NOT NULL,
  "customer_id" TEXT NOT NULL,
  "dibuat_oleh" TEXT NOT NULL,
  "sumber" "SumberJadwalSales" NOT NULL DEFAULT 'KANTOR',
  "kategori" "KategoriKunjunganSales" NOT NULL,
  "tanggal_jadwal" DATE NOT NULL,
  "catatan_jadwal" TEXT,
  "status" "StatusKunjunganSales" NOT NULL DEFAULT 'TERJADWAL',
  "checkin_at" TIMESTAMPTZ(6),
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "akurasi_meter" DOUBLE PRECISION,
  "foto_lokasi_url" VARCHAR(255),
  "keterangan_hasil" TEXT,
  "foto_hasil_trial_url" VARCHAR(255),
  "penawaran_id" TEXT,
  "hasil_penawaran" "HasilPenawaranSales",
  "catatan_nego" TEXT,
  "foto_penawaran_url" VARCHAR(255),
  "verified_by" TEXT,
  "verified_at" TIMESTAMPTZ(6),
  "catatan_verifikasi" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "kunjungan_sales_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "kunjungan_sales_nomor_kunjungan_key" ON "kunjungan_sales"("nomor_kunjungan");
CREATE INDEX IF NOT EXISTS "kunjungan_sales_sales_id_tanggal_jadwal_idx" ON "kunjungan_sales"("sales_id", "tanggal_jadwal");
CREATE INDEX IF NOT EXISTS "kunjungan_sales_status_idx" ON "kunjungan_sales"("status");
CREATE INDEX IF NOT EXISTS "kunjungan_sales_kategori_idx" ON "kunjungan_sales"("kategori");
CREATE INDEX IF NOT EXISTS "kunjungan_sales_customer_id_idx" ON "kunjungan_sales"("customer_id");
CREATE INDEX IF NOT EXISTS "kunjungan_sales_penawaran_id_idx" ON "kunjungan_sales"("penawaran_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kunjungan_sales_sales_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "kunjungan_sales"
      ADD CONSTRAINT "kunjungan_sales_sales_id_fkey"
      FOREIGN KEY ("sales_id") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kunjungan_sales_dibuat_oleh_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "kunjungan_sales"
      ADD CONSTRAINT "kunjungan_sales_dibuat_oleh_fkey"
      FOREIGN KEY ("dibuat_oleh") REFERENCES "users"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kunjungan_sales_verified_by_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "kunjungan_sales"
      ADD CONSTRAINT "kunjungan_sales_verified_by_fkey"
      FOREIGN KEY ("verified_by") REFERENCES "users"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kunjungan_sales_customer_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "kunjungan_sales"
      ADD CONSTRAINT "kunjungan_sales_customer_id_fkey"
      FOREIGN KEY ("customer_id") REFERENCES "customers"("id")
      ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'kunjungan_sales_penawaran_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "kunjungan_sales"
      ADD CONSTRAINT "kunjungan_sales_penawaran_id_fkey"
      FOREIGN KEY ("penawaran_id") REFERENCES "surat_penawaran"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 5. Tabel Barang Dibawa saat Trial
CREATE TABLE IF NOT EXISTS "trial_kunjungan_item" (
  "id" TEXT NOT NULL,
  "kunjungan_id" TEXT NOT NULL,
  "produk_id" TEXT,
  "bahan_murni_id" TEXT,
  "nama_barang" VARCHAR(160) NOT NULL,
  "satuan" VARCHAR(30) NOT NULL,
  "qty" DOUBLE PRECISION NOT NULL,

  CONSTRAINT "trial_kunjungan_item_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "trial_kunjungan_item_kunjungan_id_idx" ON "trial_kunjungan_item"("kunjungan_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'trial_kunjungan_item_kunjungan_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "trial_kunjungan_item"
      ADD CONSTRAINT "trial_kunjungan_item_kunjungan_id_fkey"
      FOREIGN KEY ("kunjungan_id") REFERENCES "kunjungan_sales"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'trial_kunjungan_item_produk_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "trial_kunjungan_item"
      ADD CONSTRAINT "trial_kunjungan_item_produk_id_fkey"
      FOREIGN KEY ("produk_id") REFERENCES "produk_mixing"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'trial_kunjungan_item_bahan_murni_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "trial_kunjungan_item"
      ADD CONSTRAINT "trial_kunjungan_item_bahan_murni_id_fkey"
      FOREIGN KEY ("bahan_murni_id") REFERENCES "bahan_murni"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- 6. Tabel Negosiasi Harga per Item Penawaran
CREATE TABLE IF NOT EXISTS "nego_penawaran_item" (
  "id" TEXT NOT NULL,
  "kunjungan_id" TEXT NOT NULL,
  "penawaran_item_id" TEXT NOT NULL,
  "nama_barang" VARCHAR(160) NOT NULL,
  "satuan" VARCHAR(30) NOT NULL,
  "qty" DOUBLE PRECISION NOT NULL,
  "harga_awal_per_satuan" DECIMAL(12, 2) NOT NULL,
  "harga_nego_per_satuan" DECIMAL(12, 2) NOT NULL,
  "harga_disetujui_satuan" DECIMAL(12, 2),

  CONSTRAINT "nego_penawaran_item_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "nego_penawaran_item_kunjungan_id_idx" ON "nego_penawaran_item"("kunjungan_id");
CREATE INDEX IF NOT EXISTS "nego_penawaran_item_penawaran_item_id_idx" ON "nego_penawaran_item"("penawaran_item_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'nego_penawaran_item_kunjungan_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "nego_penawaran_item"
      ADD CONSTRAINT "nego_penawaran_item_kunjungan_id_fkey"
      FOREIGN KEY ("kunjungan_id") REFERENCES "kunjungan_sales"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'nego_penawaran_item_penawaran_item_id_fkey'
      AND connamespace = current_schema()::regnamespace
  ) THEN
    ALTER TABLE "nego_penawaran_item"
      ADD CONSTRAINT "nego_penawaran_item_penawaran_item_id_fkey"
      FOREIGN KEY ("penawaran_item_id") REFERENCES "penawaran_item"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
