import { headers } from "next/headers";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verify } from "@node-rs/argon2";
import { prisma } from "@/lib/db";
import { authConfig } from "@/lib/auth.config";
import { catatGagal, cekTerkunci, resetThrottle } from "@/lib/login-throttle";
import { loginSchema } from "@/lib/validations/auth";

async function ambilIpRequest(): Promise<string | null> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0].trim();
    return h.get("x-real-ip");
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
//  Instance Auth.js v5 utama (Node runtime).
//  - Driver TIDAK bisa self-register: akun hanya dibuat Super Admin.
//  - Password diverifikasi dengan argon2 (hash disimpan di users.password_hash).
//  - Rate-limit (LoginThrottle) ditegakkan langsung di authorize()
//    agar tidak dapat di-bypass via /api/auth/callback/credentials.
// -------------------------------------------------------------

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Validasi bentuk input dulu
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { username, password } = parsed.data;

        // Cegah bypass brute-force via endpoint publik /api/auth/callback/credentials
        const statusKunci = await cekTerkunci(username);
        if (statusKunci.terkunci) return null;

        const user = await prisma.user.findUnique({
          where: { username },
        });

        // User tidak ada / nonaktif → catat gagal & tolak (pesan generik demi keamanan)
        if (!user || !user.isActive) {
          await catatGagal(username, await ambilIpRequest());
          return null;
        }

        const valid = await verify(user.passwordHash, password);
        if (!valid) {
          await catatGagal(username, await ambilIpRequest());
          return null;
        }

        await resetThrottle(username);

        // Objek ini menjadi `user` di callback jwt()
        return {
          id: user.id,
          nama: user.nama,
          role: user.role,
          // NextAuth mengharuskan ada 'name'/'email'; pakai username sebagai name
          name: user.nama,
        };
      },
    }),
  ],
});
