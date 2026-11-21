"use client";

import { useEffect } from "react";

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalErrorBoundary]", error);
  }, [error]);

  return (
    <html lang="id">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Gangguan Koneksi / Sinkronisasi Halaman
          </h2>
          <p className="mt-1.5 text-xs text-slate-500">
            Terjadi pembaruan sesi atau gangguan sinyal di perangkat HP Anda. Silakan ketuk tombol di bawah untuk memuat ulang.
          </p>
          {error?.message && (
            <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-left font-mono text-[11px] text-slate-600 break-words">
              Detail: {error.message}
            </div>
          )}
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                reset();
                window.location.reload();
              }}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
            >
              Muat Ulang Sekarang
            </button>
            <a
              href="/login"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700"
            >
              Kembali ke Halaman Login
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
