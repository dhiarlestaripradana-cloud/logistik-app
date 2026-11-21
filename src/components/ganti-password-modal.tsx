"use client";

import { useState, useTransition } from "react";
import { KeyRound, X, Eye, EyeOff, CheckCircle2, AlertCircle, Lock } from "lucide-react";
import { gantiPasswordMandiriAction } from "@/modules/auth/actions";

export function GantiPasswordModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [passwordLama, setPasswordLama] = useState("");
  const [passwordBaru, setPasswordBaru] = useState("");
  const [konfirmasiPassword, setKonfirmasiPassword] = useState("");
  const [showLama, setShowLama] = useState(false);
  const [showBaru, setShowBaru] = useState(false);
  const [showKonfirmasi, setShowKonfirmasi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!open) return null;

  const resetDanTutup = () => {
    if (pending || sukses) return;
    setPasswordLama("");
    setPasswordBaru("");
    setKonfirmasiPassword("");
    setError(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (passwordBaru.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }
    if (passwordBaru !== konfirmasiPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }
    if (passwordBaru === passwordLama) {
      setError("Password baru tidak boleh sama dengan password lama.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await gantiPasswordMandiriAction({
          passwordLama,
          passwordBaru,
          konfirmasiPassword,
        });
        if (!res.success) {
          setError(res.error);
          return;
        }
        setSukses(true);
        setTimeout(() => {
          window.location.replace("/login");
        }, 1200);
      } catch {
        setError("Koneksi terganggu saat mengganti password. Silakan coba lagi.");
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={resetDanTutup}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <KeyRound size={17} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Ganti Password Akun
              </h3>
              <p className="text-[11px] text-slate-500">
                Password baru langsung permanen di database.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetDanTutup}
            disabled={pending || sukses}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Tutup modal ganti password"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {sukses && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
              <span>
                Password berhasil diperbarui! Mengalihkan ke halaman login...
              </span>
            </div>
          )}

          <div>
            <label
              htmlFor="gp-lama"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Password Lama <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="gp-lama"
                type={showLama ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={pending || sukses}
                value={passwordLama}
                onChange={(e) => setPasswordLama(e.target.value)}
                placeholder="Masukkan password saat ini"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-10 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowLama((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Tampilkan password lama"
              >
                {showLama ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="gp-baru"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Password Baru (minimal 8 karakter){" "}
              <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="gp-baru"
                type={showBaru ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                disabled={pending || sukses}
                value={passwordBaru}
                onChange={(e) => setPasswordBaru(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-10 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowBaru((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Tampilkan password baru"
              >
                {showBaru ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="gp-konfirmasi"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Konfirmasi Password Baru <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="gp-konfirmasi"
                type={showKonfirmasi ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
                disabled={pending || sukses}
                value={konfirmasiPassword}
                onChange={(e) => setKonfirmasiPassword(e.target.value)}
                placeholder="Ketik ulang password baru"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-10 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowKonfirmasi((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Tampilkan konfirmasi password baru"
              >
                {showKonfirmasi ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={resetDanTutup}
              disabled={pending || sukses}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={pending || sukses}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <Lock size={14} />
              {pending ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
