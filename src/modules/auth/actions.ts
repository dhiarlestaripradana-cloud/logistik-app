"use server";

import { AuthError } from "next-auth";
import { hash, verify } from "@node-rs/argon2";
import { signIn, signOut } from "@/lib/auth";
import { verifyActiveSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { getDefaultAdminHome } from "@/lib/permissions";
import {
  gantiPasswordSchema,
  loginSchema,
  type GantiPasswordInput,
} from "@/lib/validations/auth";
import { cekTerkunci, formatSisa, resetThrottle } from "@/lib/login-throttle";

export type LoginState = {
  error?: string;
  terkunci?: boolean; // true → tampilkan gaya "kuning" (tunggu), bukan merah
  success?: boolean;
  redirectTo?: string;
} | null;

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Input tidak valid" };
  }

  const { username, password } = parsed.data;

  // ── Gerbang rate-limit: tolak lebih awal bila akun sedang terkunci ──
  const kunci = await cekTerkunci(username);
  if (kunci.terkunci) {
    return {
      error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${formatSisa(
        kunci.detikTersisa
      )}.`,
      terkunci: true,
    };
  }

  try {
    await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        role: true,
        adminProfile: { select: { allowedMenus: true } },
      },
    });

    const redirectTo = getDefaultAdminHome(
      user?.role ?? "SUPER_ADMIN",
      user?.adminProfile?.allowedMenus ?? []
    );

    return { success: true, redirectTo };
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        // Pencatatan gagal (catatGagal) sudah dieksekusi terpusat di authorize() (src/lib/auth.ts).
        // Cek apakah kegagalan barusan menyebabkan akun terkunci.
        const stat = await cekTerkunci(username);
        if (stat.terkunci) {
          return {
            error: `Terlalu banyak percobaan gagal. Akun dikunci sementara — coba lagi dalam ${formatSisa(
              stat.detikTersisa
            )}.`,
            terkunci: true,
          };
        }
        return { error: "Username atau password salah." };
      }
      return { error: "Terjadi kesalahan saat login. Coba lagi." };
    }
    return { error: "Gagal memproses login. Silakan coba lagi." };
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

// Logout varian PWA: TANPA redirect server — klien melakukan hard
// navigation (window.location) agar sesi bersih & pindah halaman
// seketika di WebView/standalone HP (revisi UAT #2.2).
export async function logoutTanpaRedirect() {
  await signOut({ redirect: false });
}

export type GantiPasswordResult =
  | { success: true }
  | { success?: false; error: string };

// Ganti Password Mandiri untuk SUPER_ADMIN & OPERASIONAL.
// Wajib verifikasi password lama (Argon2), simpan hash baru, lalu logout sesi lama.
export async function gantiPasswordMandiriAction(
  rawData: GantiPasswordInput
): Promise<GantiPasswordResult> {
  const session = await verifyActiveSession([
    "SUPER_ADMIN",
    "ADMIN",
    "OPERASIONAL",
    "SALES",
    "DRIVER",
  ]);
  if (!session) {
    return { error: "Sesi tidak valid atau akses ditolak. Silakan login ulang." };
  }

  const parsed = gantiPasswordSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Isian password tidak valid.",
    };
  }

  const { passwordLama, passwordBaru } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, username: true, passwordHash: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return { error: "Akun tidak ditemukan atau sudah dinonaktifkan." };
    }

    const cocok = await verify(user.passwordHash, passwordLama);
    if (!cocok) {
      return { error: "Password lama salah. Periksa kembali password Anda." };
    }

    const passwordHashBaru = await hash(passwordBaru, {
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: passwordHashBaru },
    });

    await resetThrottle(user.username);
    await signOut({ redirect: false });

    return { success: true };
  } catch (e) {
    console.error("[gantiPasswordMandiriAction] Gagal mengganti password:", e);
    return { error: "Gagal mengganti password. Silakan coba lagi." };
  }
}
