"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import type { CabangOption } from "@/modules/cabang/queries";
import type { RiwayatEditKasDTO } from "@/modules/kas/queries";
import { RiwayatEditKasList } from "@/modules/kas/components/riwayat-edit-kas-modal";
import {
  editPengeluaranOperasional,
  type OperasionalEditResult,
} from "../actions";

export type OperasionalEditTarget = {
  operasionalId: string;
  nomorRef: string;
  cabangId: string | null;
  tanggal: string;
  tanggalInput: string;
  metodeKas: "TUNAI" | "REKENING";
  keterangan: string;
  penerima: string;
  jumlah: number;
  hargaSatuan: number;
  totalHarga: number;
  riwayatEdit: RiwayatEditKasDTO[];
};

type FormState = {
  cabangId: string;
  tanggal: string;
  metodeKas: "TUNAI" | "REKENING";
  penerima: string;
  jumlah: string;
  hargaSatuan: string;
  keterangan: string;
  alasanEdit: string;
};

function ErrMsg({ errors, name }: { errors: Record<string, string>; name: string }) {
  const msg = errors[name];
  if (!msg) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{msg}</p>;
}

export function OperasionalEditForm({
  target,
  onClose,
  cabangs,
}: {
  target: OperasionalEditTarget | null;
  onClose: () => void;
  cabangs?: CabangOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>({
    cabangId: "",
    tanggal: "",
    metodeKas: "TUNAI",
    penerima: "",
    jumlah: "1",
    hargaSatuan: "0",
    keterangan: "",
    alasanEdit: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorUmum, setErrorUmum] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setForm({
        cabangId: target.cabangId ?? cabangs?.[0]?.id ?? "",
        tanggal: target.tanggalInput,
        metodeKas: target.metodeKas,
        penerima: target.penerima === "—" ? "" : target.penerima,
        jumlah: String(target.jumlah),
        hargaSatuan: String(target.hargaSatuan),
        keterangan: target.keterangan,
        alasanEdit: "",
      });
      setErrors({});
      setErrorUmum(null);
    }
  }, [target, cabangs]);

  if (!target) return null;

  const ubah = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const err = (k: string) => (errors[k] ? "border-red-400" : "");

  const qtyNum = parseFloat(form.jumlah) || 0;
  const hargaNum = parseFloat(form.hargaSatuan) || 0;
  const totalBaru = toMoney(qtyNum * hargaNum);
  const selisih = toMoney(totalBaru - target.totalHarga);

  const simpan = () =>
    startTransition(async () => {
      setErrors({});
      setErrorUmum(null);

      const res: OperasionalEditResult = await editPengeluaranOperasional({
        operasionalId: target.operasionalId,
        cabangId: form.cabangId || undefined,
        tanggal: form.tanggal,
        metodeKas: form.metodeKas,
        penerima: form.penerima,
        jumlah: form.jumlah,
        hargaSatuan: form.hargaSatuan,
        keterangan: form.keterangan,
        alasanEdit: form.alasanEdit,
      });

      if (res.success) {
        onClose();
        router.refresh();
        return;
      }

      setErrors(res.fieldErrors ?? {});
      setErrorUmum(res.error ?? "Gagal menyimpan perubahan pengeluaran operasional.");
    });

  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      title={`Edit Operasional Kantor — ${target.nomorRef}`}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-950">
          Nilai saat ini:{" "}
          <strong className="text-red-700">{formatRupiah(target.totalHarga)}</strong> (
          {target.jumlah.toLocaleString("id-ID")} × {formatRupiah(target.hargaSatuan)}) ·{" "}
          {target.metodeKas === "REKENING" ? "Transfer" : "Tunai"} · {target.tanggal}.
          <span className="block pt-0.5 text-[11px] text-blue-800">
            Perubahan otomatis disinkronkan antara <b>Operasional Kantor</b> dan{" "}
            <b>Buku Kas Umum</b>.
          </span>
        </div>

        {cabangs && cabangs.length > 0 && (
          <div>
            <Label htmlFor="edit-op-cabang">Cabang *</Label>
            <Select
              id="edit-op-cabang"
              value={form.cabangId}
              onChange={(e) => ubah({ cabangId: e.target.value })}
            >
              {cabangs.map((c) => (
                <option key={c.id} value={c.id}>
                  Cabang {c.nama} ({c.kode})
                </option>
              ))}
            </Select>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="edit-op-tanggal">Tanggal *</Label>
            <Input
              id="edit-op-tanggal"
              type="date"
              value={form.tanggal}
              onChange={(e) => ubah({ tanggal: e.target.value })}
              className={cn(err("tanggal"))}
            />
            <ErrMsg errors={errors} name="tanggal" />
          </div>

          <div>
            <Label htmlFor="edit-op-metode">Metode Pembayaran *</Label>
            <Select
              id="edit-op-metode"
              value={form.metodeKas}
              onChange={(e) =>
                ubah({ metodeKas: e.target.value as "TUNAI" | "REKENING" })
              }
              className={cn(err("metodeKas"))}
            >
              <option value="TUNAI">Tunai (Dompet Tunai)</option>
              <option value="REKENING">Transfer (Dompet Rekening)</option>
            </Select>
            <ErrMsg errors={errors} name="metodeKas" />
          </div>

          <div className="col-span-2">
            <Label htmlFor="edit-op-penerima">Penerima Dana *</Label>
            <Input
              id="edit-op-penerima"
              value={form.penerima}
              onChange={(e) => ubah({ penerima: e.target.value })}
              className={cn(err("penerima"))}
            />
            <ErrMsg errors={errors} name="penerima" />
          </div>

          <div>
            <Label htmlFor="edit-op-jumlah">Jumlah (Qty) *</Label>
            <Input
              id="edit-op-jumlah"
              type="number"
              step="any"
              min="0.01"
              value={form.jumlah}
              onChange={(e) => ubah({ jumlah: e.target.value })}
              className={cn(err("jumlah"))}
            />
            <ErrMsg errors={errors} name="jumlah" />
          </div>

          <div>
            <Label htmlFor="edit-op-harga">Harga Satuan (Rp) *</Label>
            <Input
              id="edit-op-harga"
              type="number"
              step="any"
              min="0.01"
              value={form.hargaSatuan}
              onChange={(e) => ubah({ hargaSatuan: e.target.value })}
              className={cn(err("hargaSatuan"))}
            />
            <ErrMsg errors={errors} name="hargaSatuan" />
          </div>
        </div>

        <div>
          <Label htmlFor="edit-op-keterangan">Keterangan *</Label>
          <Textarea
            id="edit-op-keterangan"
            rows={2}
            value={form.keterangan}
            onChange={(e) => ubah({ keterangan: e.target.value })}
            className={cn(err("keterangan"))}
          />
          <ErrMsg errors={errors} name="keterangan" />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
          <div>
            <div className="text-sm text-slate-600">Total Baru (Qty × Harga Satuan)</div>
            {selisih !== 0 && (
              <div
                className={cn(
                  "text-xs font-medium",
                  selisih > 0 ? "text-red-600" : "text-emerald-700"
                )}
              >
                Selisih: {selisih > 0 ? "+" : ""}
                {formatRupiah(selisih)}
              </div>
            )}
          </div>
          <span className="text-lg font-semibold text-slate-900">
            {formatRupiah(totalBaru)}
          </span>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3">
          <Label htmlFor="edit-op-alasan" className="text-amber-950">
            Catatan / Alasan Edit (Wajib) *
          </Label>
          <Textarea
            id="edit-op-alasan"
            rows={2}
            value={form.alasanEdit}
            onChange={(e) => ubah({ alasanEdit: e.target.value })}
            placeholder="Contoh: Koreksi harga satuan sesuai struk toko / metode bayar salah pilih..."
            className={cn("mt-1 bg-white", err("alasanEdit"))}
          />
          <ErrMsg errors={errors} name="alasanEdit" />
          <p className="mt-1 text-[11px] text-amber-800">
            Perubahan akan ditolak otomatis jika menyebabkan saldo dompet menjadi minus.
          </p>
        </div>

        {errorUmum && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorUmum}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="button" onClick={simpan} disabled={pending}>
            {pending ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>

        {target.riwayatEdit.length > 0 && (
          <RiwayatEditKasList items={target.riwayatEdit} />
        )}
      </div>
    </Dialog>
  );
}
