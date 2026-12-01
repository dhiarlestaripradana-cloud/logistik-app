import { z } from "zod";
import { optionalDate, optionalId, optionalStr } from "@/lib/utils/zod";
import { PERMISSION_KEYS } from "@/lib/permissions";

export const JENIS_KELAMIN = ["LAKI_LAKI", "PEREMPUAN"] as const;

export const adminUserSchema = z.object({
  id: optionalId,
  nama: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username hanya boleh huruf, angka, titik, - atau _")
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() !== "" ? v.trim() : undefined))
    .refine(
      (v) => !v || v.length >= 6,
      "Password minimal 6 karakter"
    ),
  namaRole: z
    .string()
    .trim()
    .min(2, "Nama role / jabatan wajib diisi (mis. Admin Solo, Admin Penawaran)")
    .max(80),
  cabangId: optionalId, // kosong/undefined = Semua Cabang (Pusat / Global)
  telepon: optionalStr(20),
  nik: optionalStr(25),
  jenisKelamin: z
    .preprocess(
      (v) => (v === "" || v === null ? undefined : v),
      z.enum(JENIS_KELAMIN).optional()
    ),
  tempatLahir: optionalStr(100),
  tanggalLahir: optionalDate,
  alamat: optionalStr(1000),
  allowedMenus: z
    .array(z.enum(PERMISSION_KEYS))
    .min(1, "Pilih minimal 1 menu/fitur untuk akun admin ini"),
});

export type AdminUserInput = z.infer<typeof adminUserSchema>;
