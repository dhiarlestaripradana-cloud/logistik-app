import { z } from "zod";
import { optionalId } from "@/lib/utils/zod";
import { METODE_KAS } from "@/modules/kas/schema";

export const operasionalSchema = z.object({
  cabangId: optionalId,
  tanggal: z.coerce.date({
    errorMap: () => ({ message: "Tanggal wajib diisi" }),
  }),
  metodeKas: z
    .enum(METODE_KAS, {
      errorMap: () => ({ message: "Metode pembayaran wajib dipilih" }),
    })
    .default("TUNAI"),
  keterangan: z
    .string()
    .trim()
    .min(3, "Keterangan minimal 3 karakter (mis. 'Beli ATK: kertas A4')"),
  penerima: z
    .string()
    .trim()
    .min(1, "Penerima dana wajib diisi (vendor/toko/petugas)")
    .max(100),
  jumlah: z.coerce
    .number({ invalid_type_error: "Jumlah (Qty) harus angka" })
    .positive("Jumlah (Qty) harus lebih dari 0"),
  hargaSatuan: z.coerce
    .number({ invalid_type_error: "Harga satuan harus angka" })
    .positive("Harga satuan harus lebih dari 0"),
});

export const editOperasionalSchema = operasionalSchema.extend({
  operasionalId: z.string().uuid("ID pengeluaran operasional tidak valid"),
  alasanEdit: z
    .string()
    .trim()
    .min(3, "Catatan alasan edit wajib diisi (minimal 3 karakter)")
    .max(500, "Catatan alasan edit maksimal 500 karakter"),
});

export type EditOperasionalInput = z.infer<typeof editOperasionalSchema>;
