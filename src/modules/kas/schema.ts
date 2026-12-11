import { z } from "zod";
import { optionalId } from "@/lib/utils/zod";

export const TIPE_KAS = ["MASUK", "KELUAR"] as const;
export const METODE_KAS = ["TUNAI", "REKENING"] as const;
export type MetodeKasValue = (typeof METODE_KAS)[number];

export const METODE_KAS_LABEL: Record<MetodeKasValue, string> = {
  TUNAI: "Tunai",
  REKENING: "Transfer (Rekening)",
};

export const DOMPET_KAS_LABEL: Record<MetodeKasValue, string> = {
  TUNAI: "Dompet Tunai",
  REKENING: "Dompet Rekening",
};

// Form kas manual: tanggal, tipe, metode/dompet, pemberi, penerima, nominal, keterangan.
// Kolom `kategori` di DB tetap ada (dibutuhkan entri OTOMATIS settlement &
// operasional), tapi untuk input manual diisi server secara diam-diam:
//   MASUK  → MODAL_MASUK   |   KELUAR → LAIN_LAIN

export const kasManualSchema = z.object({
  cabangId: optionalId,
  tanggal: z.coerce.date({
    errorMap: () => ({ message: "Tanggal wajib diisi" }),
  }),
  tipe: z.enum(TIPE_KAS, {
    errorMap: () => ({ message: "Tipe (Masuk/Keluar) wajib dipilih" }),
  }),
  metodeKas: z
    .enum(METODE_KAS, {
      errorMap: () => ({ message: "Metode (Tunai/Transfer) wajib dipilih" }),
    })
    .default("TUNAI"),
  nominal: z.coerce
    .number({ invalid_type_error: "Nominal harus angka" })
    .positive("Nominal harus lebih dari 0"),
  pemberi: z
    .string()
    .trim()
    .min(1, "Pemberi dana wajib diisi")
    .max(100, "Pemberi maksimal 100 karakter"),
  penerima: z
    .string()
    .trim()
    .min(1, "Penerima dana wajib diisi")
    .max(100, "Penerima maksimal 100 karakter"),
  keterangan: z.string().trim().min(3, "Keterangan minimal 3 karakter"),
});

export type KasManualInput = z.infer<typeof kasManualSchema>;

export const editKasManualSchema = kasManualSchema.extend({
  id: z.string().uuid("ID transaksi kas tidak valid"),
  alasanEdit: z
    .string()
    .trim()
    .min(3, "Catatan alasan edit wajib diisi (minimal 3 karakter)")
    .max(500, "Catatan alasan edit maksimal 500 karakter"),
});

export type EditKasManualInput = z.infer<typeof editKasManualSchema>;
