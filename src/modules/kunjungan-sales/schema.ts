import { z } from "zod";

export const KATEGORI_KUNJUNGAN = ["VISIT", "TRIAL", "PENAWARAN"] as const;
export type KategoriKunjungan = (typeof KATEGORI_KUNJUNGAN)[number];

export const KATEGORI_LABEL: Record<KategoriKunjungan, string> = {
  VISIT: "Visit",
  TRIAL: "Trial Produk",
  PENAWARAN: "Penawaran Harga",
};

export const STATUS_KUNJUNGAN_LABEL: Record<string, string> = {
  TERJADWAL: "Terjadwal",
  SELESAI: "Selesai",
  MENUNGGU_VERIFIKASI_NEGO: "Menunggu Verifikasi Nego",
  NEGO_DISETUJUI: "Nego Disetujui (DEAL)",
  NEGO_DITOLAK: "Nego Ditolak",
  MENUNGGU_VERIFIKASI_BATAL: "Menunggu Verifikasi Batal",
  DIBATALKAN: "Dibatalkan",
};

export const trialItemInputSchema = z.object({
  barangKey: z.string().trim().min(1, "Barang trial wajib dipilih"),
  qty: z
    .number({ invalid_type_error: "Quantity harus berupa angka" })
    .positive("Quantity harus lebih dari 0"),
});

export const tujuanKunjunganItemSchema = z
  .object({
    customerId: z.string().trim().min(1, "Customer wajib dipilih"),
    kategori: z.enum(KATEGORI_KUNJUNGAN, {
      errorMap: () => ({ message: "Kategori kunjungan wajib dipilih" }),
    }),
    penawaranId: z.string().trim().optional(),
    trialItems: z.array(trialItemInputSchema).optional(),
    catatanJadwal: z.string().trim().max(1000).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.kategori === "PENAWARAN" && (!d.penawaranId || d.penawaranId.trim() === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["penawaranId"],
        message:
          "Kategori Penawaran Harga wajib memilih Surat Penawaran (SPH) milik customer ini.",
      });
    }
  });

export const buatJadwalSalesBatchSchema = z
  .object({
    salesId: z.string().trim().min(1, "Sales wajib dipilih"),
    tanggalJadwal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jadwal wajib diisi (YYYY-MM-DD)"),
    tujuan: z
      .array(tujuanKunjunganItemSchema)
      .min(1, "Minimal 1 customer tujuan wajib diisi")
      .max(20, "Maksimal 20 customer tujuan dalam sekali simpan"),
  })
  .superRefine((d, ctx) => {
    d.tujuan.forEach((item, idx) => {
      if (item.kategori === "TRIAL" && (!item.trialItems || item.trialItems.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["tujuan", idx, "trialItems"],
          message: `Tujuan #${idx + 1} (Trial Produk) wajib mengisi minimal 1 barang trial yang dibawa sales.`,
        });
      }
    });
  });

export const tujuanDadakanItemSchema = z.object({
  customerId: z.string().trim().min(1, "Customer wajib dipilih"),
  catatanJadwal: z.string().trim().max(500).optional(),
});

export const buatKunjunganDadakanBatchSchema = z.object({
  tujuan: z
    .array(tujuanDadakanItemSchema)
    .min(1, "Minimal 1 customer tujuan wajib diisi")
    .max(20, "Maksimal 20 customer tujuan dalam sekali simpan"),
});

export const buatJadwalSalesSchema = z
  .object({
    salesId: z.string().trim().min(1, "Sales wajib dipilih"),
    customerId: z.string().trim().min(1, "Customer wajib dipilih"),
    kategori: z.enum(KATEGORI_KUNJUNGAN, {
      errorMap: () => ({ message: "Kategori kunjungan wajib dipilih" }),
    }),
    tanggalJadwal: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal jadwal wajib diisi (YYYY-MM-DD)"),
    penawaranId: z.string().trim().optional(),
    catatanJadwal: z.string().trim().max(1000).optional(),
  })
  .superRefine((d, ctx) => {
    if (d.kategori === "PENAWARAN" && (!d.penawaranId || d.penawaranId.trim() === "")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["penawaranId"],
        message:
          "Kategori Penawaran Harga wajib memilih Surat Penawaran (SPH) milik customer ini.",
      });
    }
  });

export const buatKunjunganDadakanSchema = z.object({
  customerId: z.string().trim().min(1, "Customer wajib dipilih dari Master Customer"),
  catatanJadwal: z.string().trim().max(500).optional(),
});

export const negoItemInputSchema = z.object({
  penawaranItemId: z.string().trim().min(1),
  hargaNegoPerSatuan: z
    .number({ invalid_type_error: "Harga nego wajib berupa angka" })
    .positive("Harga nego harus lebih dari Rp 0"),
});

export const submitKunjunganSalesSchema = z.object({
  kunjunganId: z.string().trim().min(1, "ID kunjungan tidak valid"),
  latitude: z
    .number({ invalid_type_error: "Lokasi GPS wajib diambil" })
    .min(-90)
    .max(90),
  longitude: z
    .number({ invalid_type_error: "Lokasi GPS wajib diambil" })
    .min(-180)
    .max(180),
  akurasiMeter: z.number().min(0).max(50000).optional(),
  fotoLokasiUrl: z
    .string()
    .trim()
    .regex(/^\/uploads\/[A-Za-z0-9._-]+\.jpg$/, "Foto lokasi realtime wajib diambil"),
  keteranganHasil: z
    .string()
    .trim()
    .min(3, "Keterangan hasil kunjungan minimal 3 karakter")
    .max(2000),
  // Khusus TRIAL
  trialItems: z.array(trialItemInputSchema).optional(),
  fotoHasilTrialUrl: z
    .string()
    .trim()
    .regex(/^\/uploads\/[A-Za-z0-9._-]+\.jpg$/, "Foto hasil trial tidak valid")
    .optional()
    .or(z.literal("")),
  // Khusus PENAWARAN
  hasilPenawaran: z.enum(["LANGSUNG_ACC", "ADA_NEGO"]).optional(),
  catatanNego: z.string().trim().max(2000).optional(),
  negoItems: z.array(negoItemInputSchema).optional(),
  fotoPenawaranUrl: z
    .string()
    .trim()
    .regex(/^\/uploads\/[A-Za-z0-9._-]+\.jpg$/, "Foto bukti penawaran tidak valid")
    .optional()
    .or(z.literal("")),
});

export const verifikasiNegoSalesSchema = z.object({
  kunjunganId: z.string().trim().min(1, "ID kunjungan tidak valid"),
  keputusan: z.enum(["SETUJUI", "TOLAK"]),
  catatanVerifikasi: z.string().trim().max(1500).optional(),
  itemsDisetujui: z
    .array(
      z.object({
        negoItemId: z.string().trim().min(1),
        hargaDisetujuiSatuan: z.number().positive("Harga disetujui harus > Rp 0"),
      })
    )
    .optional(),
});

export const ajukanBatalKunjunganSchema = z.object({
  kunjunganId: z.string().trim().min(1, "ID kunjungan tidak valid"),
  alasanBatal: z
    .string()
    .trim()
    .min(5, "Catatan alasan pembatalan minimal 5 karakter")
    .max(2000),
  fotoBuktiBatalUrl: z
    .string()
    .trim()
    .regex(
      /^\/uploads\/[A-Za-z0-9._-]+\.jpg$/,
      "Foto bukti pembatalan wajib diunggah"
    ),
});

export const verifikasiBatalSalesSchema = z.object({
  kunjunganId: z.string().trim().min(1, "ID kunjungan tidak valid"),
  keputusan: z.enum(["SETUJUI_BATAL", "TOLAK_BATAL"]),
  catatanVerifikasi: z.string().trim().max(1500).optional(),
  batalkanSph: z.boolean().optional(),
});
