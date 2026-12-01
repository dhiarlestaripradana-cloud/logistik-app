"use client";

import { useState, useTransition } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { logoutTanpaRedirect } from "@/modules/auth/actions";
import { GantiPasswordModal } from "@/components/ganti-password-modal";

export function SalesProfilActions() {
  const [modalOpen, setModalOpen] = useState(false);
  const [keluarPending, startTransition] = useTransition();

  const keluar = () =>
    startTransition(async () => {
      try {
        await logoutTanpaRedirect();
      } finally {
        window.location.replace("/login");
      }
    });

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 active:scale-[0.99]"
      >
        <KeyRound size={16} /> Ganti Password
      </button>

      <button
        type="button"
        disabled={keluarPending}
        onClick={keluar}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 active:scale-[0.99] disabled:opacity-60"
      >
        <LogOut size={16} />
        {keluarPending ? "Keluar..." : "Keluar dari Akun"}
      </button>

      <GantiPasswordModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
