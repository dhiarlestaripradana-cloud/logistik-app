-- AlterTable nego_penawaran_item (jejak CRN awal vs CRN disetujui Super Admin saat verifikasi nego)
ALTER TABLE "nego_penawaran_item"
  ADD COLUMN IF NOT EXISTS "crn_awal_per_unit" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "crn_disetujui_per_unit" DECIMAL(12, 2);
