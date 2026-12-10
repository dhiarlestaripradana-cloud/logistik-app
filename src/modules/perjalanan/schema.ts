import { z } from "zod";
import { optionalId, optionalStr } from "@/lib/utils/zod";
import { METODE_KAS } from "@/modules/kas/schema";

export const MAKS_TUJUAN = 100;

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Satu baris tujuan pada repeater multi-drop (bisa Customer ATAU Supplier).
export const tujuanRowSchema = z
  .object({
    customerId: z
      .string()
      .trim()
      .optional()
      .default(""),
    supplierId: z
      .string()
      .trim()
      .max(64, "ID supplier tidak valid")
      .optional()
      .default(""),
    uangSatpam: z.coerce
      .number({ invalid_type_error: "Uang satpam harus angka" })
      .min(0, "Uang satpam tidak boleh negatif"),
    uangGudang: z.coerce
      .number({ invalid_type_error: "Uang gudang harus angka" })
      .min(0, "Uang gudang harus angka dan tidak boleh negatif"),
  })
  .superRefine((row, ctx) => {
    const hasCust = row.customerId.length > 0;
    const hasSupp = row.supplierId.length > 0;
    if (!hasCust && !hasSupp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Tujuan (Customer atau Supplier) wajib dipilih di setiap baris",
      });
      return;
    }
    if (hasCust && hasSupp) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Satu baris tujuan hanya boleh memilih Customer atau Supplier",
      });
      return;
    }
    if (hasCust && !uuidRegex.test(row.customerId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Customer tujuan tidak valid",
      });
    }
  });

export type TujuanRowInput = z.infer<typeof tujuanRowSchema>;

// Repeater dikirim sebagai satu hidden input JSON (pola sama dgn multi-SIM).
const tujuanField = z.preprocess((v) => {
  if (typeof v !== "string" || v.trim() === "") return [];
  try {
    return JSON.parse(v);
  } catch {
    return "JSON_RUSAK";
  }
}, z
  .array(tujuanRowSchema)
  .min(1, "Minimal harus ada 1 tujuan pengiriman")
  .max(MAKS_TUJUAN, `Maksimal ${MAKS_TUJUAN} titik drop per Surat Jalan`));

export const suratJalanSchema = z
  .object({
    id: optionalId, // terisi = edit DRAFT / DITUGASKAN
    cabangId: optionalId,
    kendaraanId: z.string().uuid({ message: "Armada wajib dipilih" }),
    driverId: z.string().uuid({ message: "Driver wajib dipilih" }),
    tanggalBerangkat: z.coerce.date({
      errorMap: () => ({ message: "Tanggal berangkat wajib diisi" }),
    }),
    // kmAwal TIDAK diterima dari klien — diturunkan server dari
    // kendaraan.odometerSaatIni (anti-typo & anti-manipulasi DevTools).
    uangJalan: z.coerce
      .number({ invalid_type_error: "Uang jalan harus angka" })
      .min(0, "Uang jalan tidak boleh negatif"),
    metodeUangJalan: z
      .enum(METODE_KAS, {
        errorMap: () => ({ message: "Metode pemberian uang jalan wajib dipilih" }),
      })
      .default("TUNAI"),
    catatan: optionalStr(1000),
    // Checkbox konfirmasi memakai armada PERLU_SERVIS untuk rute dekat.
    overrideServis: z.preprocess((v) => v === "1" || v === "on", z.boolean()),
    tujuan: tujuanField,
  })
  .superRefine((val, ctx) => {
    const keys = val.tujuan.map((t) =>
      t.supplierId ? `SUPP:${t.supplierId}` : `CUST:${t.customerId}`
    );
    if (new Set(keys).size !== keys.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["tujuan"],
        message: "Tujuan yang sama muncul lebih dari satu kali di daftar tujuan",
      });
    }
  });

export type SuratJalanInput = z.infer<typeof suratJalanSchema>;
