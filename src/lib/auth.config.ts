import type { NextAuthConfig } from "next-auth";

// -------------------------------------------------------------
//  Konfigurasi "edge-safe": TIDAK meng-import Prisma atau argon2.
//  Dipakai middleware (Edge runtime). Provider asli ada di auth.ts.
// -------------------------------------------------------------

// Semua rute area admin — WAJIB ditambah setiap kali modul baru punya halaman.
const ADMIN_PREFIXES = [
  "/dashboard",
  "/master-cabang",
  "/akun",
  "/kendaraan",
  "/customer",
  "/driver",
  "/kunjungan-sales",
  "/kas",
  "/operasional",
  "/perjalanan",
  "/surat-jalan-eksternal",
  "/master-bbm",
  "/verifikasi",
  "/laporan",
  "/penawaran",
  "/master",
  "/print",
  "/api/pdf",
  "/api/penawaran",
  "/api/katalog",
  "/api/export",
];

// Rute area driver (PWA).
const DRIVER_PREFIXES = ["/tugas", "/riwayat"];

// Rute area sales lapangan (PWA).
const SALES_PREFIXES = ["/sales"];

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.nama = (user as { nama?: string }).nama;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as
          | "SUPER_ADMIN"
          | "ADMIN"
          | "OPERASIONAL"
          | "DRIVER"
          | "SALES";
        session.user.nama = token.nama as string;
      }
      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const role = auth?.user?.role;
      const isLoggedIn = !!auth?.user;

      const isAdminArea = ADMIN_PREFIXES.some((p) => pathname.startsWith(p));
      const isDriverArea = DRIVER_PREFIXES.some((p) => pathname.startsWith(p));
      const isSalesArea = SALES_PREFIXES.some((p) => pathname.startsWith(p));
      const isLoginPage = pathname === "/login";

      // Beranda per role: ADMIN akan diarahkan otomatis ke menu pertamanya di `/`
      const home =
        role === "DRIVER"
          ? "/tugas"
          : role === "SALES"
            ? "/sales"
            : role === "OPERASIONAL"
              ? "/operasional"
              : role === "ADMIN"
                ? "/"
                : "/dashboard";

      if (isLoggedIn && isLoginPage) {
        // Jika diarahkan ke /login?expired=1 karena akun dinonaktifkan / sesi DB dicabut,
        // jangan redirect balik ke beranda agar tidak terjadi infinite redirect loop.
        if (request.nextUrl.searchParams.has("expired")) {
          return true;
        }
        return Response.redirect(new URL(home, request.nextUrl));
      }

      if (isAdminArea) {
        if (!isLoggedIn) return false;
        if (role === "DRIVER")
          return Response.redirect(new URL("/tugas", request.nextUrl));
        if (role === "SALES") {
          // Sales boleh membuka PDF Surat Penawaran yang tertaut ke kunjungannya (diverifikasi server-side di route)
          if (pathname.startsWith("/api/penawaran/") && pathname.endsWith("/pdf")) {
            return true;
          }
          return Response.redirect(new URL("/sales", request.nextUrl));
        }
        if (role === "OPERASIONAL") {
          // OPERASIONAL hanya boleh /operasional — menu lain terlarang.
          if (pathname.startsWith("/operasional")) return true;
          return Response.redirect(new URL("/operasional", request.nextUrl));
        }
        // SUPER_ADMIN & ADMIN lolos ke layer server-side RBAC (cek izin real-time di DB)
        return true;
      }

      if (isDriverArea) {
        if (!isLoggedIn) return false;
        if (role !== "DRIVER")
          return Response.redirect(new URL(home, request.nextUrl));
        return true;
      }

      if (isSalesArea) {
        if (!isLoggedIn) return false;
        if (role !== "SALES")
          return Response.redirect(new URL(home, request.nextUrl));
        return true;
      }

      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
