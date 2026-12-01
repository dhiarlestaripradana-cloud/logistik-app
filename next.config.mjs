import withSerwistInit from "@serwist/next";

// Service worker HANYA aktif di production build — saat `npm run dev`
// dimatikan agar hot-reload tidak diganggu cache.
const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone", // wajib untuk image Docker ramping
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "@prisma/client", "puppeteer"],
  experimental: {
    serverActions: {
      // Laporan driver membawa beberapa foto (masing2 < 300KB hasil kompresi
      // klien) — default 1MB terlalu sempit.
      bodySizeLimit: "6mb",
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
