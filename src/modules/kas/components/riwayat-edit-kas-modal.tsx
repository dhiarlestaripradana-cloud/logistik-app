"use client";

import { History } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { RiwayatEditKasDTO } from "../queries";

export function RiwayatEditKasList({
  items,
}: {
  items: RiwayatEditKasDTO[];
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
        <History size={13} />
        Riwayat Edit ({items.length})
      </div>
      <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
        {items.map((h) => (
          <div
            key={h.id}
            className="rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
              <span className="font-semibold text-slate-800">
                {h.editedByNama}
              </span>
              <span className="font-mono">{h.createdAtLabel}</span>
            </div>
            <div className="mt-1 font-medium text-slate-800">
              {h.ringkasanPerubahan}
            </div>
            <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-[11px] text-amber-950">
              <strong>Catatan:</strong> {h.alasanEdit}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RiwayatEditKasModal({
  open,
  onClose,
  nomorRef,
  keterangan,
  items,
}: {
  open: boolean;
  onClose: () => void;
  nomorRef: string;
  keterangan: string;
  items: RiwayatEditKasDTO[];
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Riwayat Edit — ${nomorRef}`}
    >
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">Transaksi:</span>{" "}
          {keterangan}
        </div>

        <RiwayatEditKasList items={items} />

        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
