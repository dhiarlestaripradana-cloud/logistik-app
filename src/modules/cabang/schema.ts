import { z } from "zod";
import { optionalId, optionalStr } from "@/lib/utils/zod";

export const cabangSchema = z.object({
  id: optionalId,
  kode: z
    .string()
    .trim()
    .min(2, "Kode cabang minimal 2 karakter")
    .max(20, "Kode cabang maksimal 20 karakter")
    .regex(/^[A-Za-z0-9_-]+$/, "Kode cabang hanya boleh huruf, angka, - atau _")
    .transform((v) => v.toUpperCase()),
  nama: z
    .string()
    .trim()
    .min(2, "Nama cabang minimal 2 karakter")
    .max(80, "Nama cabang maksimal 80 karakter"),
  alamat: optionalStr(500),
  tambahanOngkirPerSatuan: z.coerce
    .number({ invalid_type_error: "Tambahan ongkir harus berupa angka" })
    .min(0, "Tambahan ongkir minimal Rp 0")
    .default(0),
});

export type CabangInput = z.infer<typeof cabangSchema>;
