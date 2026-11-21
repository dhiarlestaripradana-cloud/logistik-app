import { z } from "zod";

// Satu sumber kebenaran validasi login — dipakai di form (klien) & Server Action.
export const loginSchema = z.object({
  username: z
    .string()
    .min(1, { message: "Username wajib diisi" })
    .max(50, { message: "Username terlalu panjang" }),
  password: z.string().min(1, { message: "Password wajib diisi" }),
});

export type LoginInput = z.infer<typeof loginSchema>;

// Validasi Ganti Password Mandiri (Super Admin & Staf Operasional)
export const gantiPasswordSchema = z
  .object({
    passwordLama: z
      .string()
      .min(1, { message: "Password lama wajib diisi." }),
    passwordBaru: z
      .string()
      .min(8, { message: "Password baru minimal 8 karakter." })
      .max(72, { message: "Password baru maksimal 72 karakter." }),
    konfirmasiPassword: z
      .string()
      .min(1, { message: "Konfirmasi password baru wajib diisi." }),
  })
  .refine((d) => d.passwordBaru === d.konfirmasiPassword, {
    message: "Konfirmasi password baru tidak cocok.",
    path: ["konfirmasiPassword"],
  })
  .refine((d) => d.passwordBaru !== d.passwordLama, {
    message: "Password baru tidak boleh sama dengan password lama.",
    path: ["passwordBaru"],
  });

export type GantiPasswordInput = z.infer<typeof gantiPasswordSchema>;
