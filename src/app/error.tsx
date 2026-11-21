"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw, LogIn } from "lucide-react";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AppErrorBoundary]", error);
  }, [error]);

  const muatUlangPenuh = async () => {
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      /* abaikan */
    }
    window.location.reload();
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <AlertTriangle size={24} />
        </div>
        <h2 className="text-base font-bold text-slate-900">
          Gangguan Koneksi / Sinkronisasi Halaman
        </h2>
        <p className="mt-1.5 text-xs text-slate-500">
          Halaman mengalami kendala saat memuat data di perangkat ini. Data atau draft laporan Anda tetap aman.
        </p>
        {error?.message && (
          <div className="mt-3 rounded-xl bg-slate-50 p-2.5 text-left font-mono text-[11px] text-slate-600 break-words">
            Info teknis: {error.message}
            {error.digest ? ` (${error.digest})` : ""}
          </div>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              reset();
              void muatUlangPenuh();
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <RotateCcw size={15} />
            Muat Ulang Halaman
          </button>
          <a
            href="/login"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LogIn size={15} />
            Ke Halaman Utama
          </a>
        </div>
      </div>
    </div>
  );
}
