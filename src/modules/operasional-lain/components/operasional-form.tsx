"use client";

import { useActionState, useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import type { ActionState } from "@/lib/action-state";
import type { CabangOption } from "@/modules/cabang/queries";
import { catatPengeluaranOperasional } from "../actions";

export function PengeluaranForm({
  open,
  onClose,
  cabangs,
  defaultCabangId,
  lockedCabangNama,
}: {
  open: boolean;
  onClose: () => void;
  cabangs?: CabangOption[];
  defaultCabangId?: string;
  lockedCabangNama?: string | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    catatPengeluaranOperasional,
    null
  );
  // Preview total real-time di klien; nilai FINAL tetap dihitung server.
  const [jumlah, setJumlah] = useState(1);
  const [hargaSatuan, setHargaSatuan] = useState(0);
  const total = toMoney(jumlah * hargaSatuan);

  useEffect(() => {
    if (state?.success) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog open={open} onClose={onClose} title="Catat Pengeluaran Kantor">
      <form action={formAction} className="space-y-4">
        {!lockedCabangNama && cabangs && cabangs.length > 0 && (
          <div>
            <Label htmlFor="op-cabangId">Cabang *</Label>
            <Select
              id="op-cabangId"
              name="cabangId"
              defaultValue={defaultCabangId || cabangs[0]?.id || ""}
              required
            >
              {cabangs.map((c) => (
                <option key={c.id} value={c.id}>
                  Cabang {c.nama} ({c.kode})
                </option>
              ))}
            </Select>
          </div>
        )}
        {lockedCabangNama && (
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Pengeluaran dicatat ke <b>Cabang {lockedCabangNama}</b> (memotong Kas {lockedCabangNama}).
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="tanggal">Tanggal *</Label>
            <Input id="tanggal" name="tanggal" type="date" required />
          </div>
          <div>
            <Label htmlFor="metodeKas">Metode Pembayaran *</Label>
            <Select id="metodeKas" name="metodeKas" defaultValue="TUNAI" required>
              <option value="TUNAI">Tunai (Dompet Tunai)</option>
              <option value="REKENING">Transfer (Dompet Rekening)</option>
            </Select>
          </div>
          <div className="col-span-2">
            <Label htmlFor="penerima">Penerima Dana *</Label>
            <Input id="penerima" name="penerima" placeholder="Toko ATK Sinar / PLN / Bengkel..." required />
          </div>
          <div>
            <Label htmlFor="jumlah">Jumlah (Qty) *</Label>
            <Input
              id="jumlah"
              name="jumlah"
              type="number"
              step="any"
              min="0.01"
              defaultValue={1}
              onChange={(e) => setJumlah(parseFloat(e.target.value) || 0)}
              required
            />
          </div>
          <div>
            <Label htmlFor="hargaSatuan">Harga Satuan (Rp) *</Label>
            <Input
              id="hargaSatuan"
              name="hargaSatuan"
              type="number"
              step="any"
              min="0.01"
              onChange={(e) => setHargaSatuan(parseFloat(e.target.value) || 0)}
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="keterangan">Keterangan *</Label>
          <Textarea id="keterangan" name="keterangan" placeholder="Contoh: Beli kertas A4 2 rim untuk kantor" required />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
          <span className="text-sm text-slate-500">Total Harga (Qty × Harga Satuan)</span>
          <span className="text-lg font-semibold text-slate-900">{formatRupiah(total)}</span>
        </div>
        <p className="text-xs text-slate-400">
          Saat disimpan, sistem otomatis membuat entri KELUAR di Buku Kas Umum dan memotong saldo — dalam satu transaksi atomik.
        </p>

        {state?.error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Memproses..." : "Simpan & Potong Kas"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
