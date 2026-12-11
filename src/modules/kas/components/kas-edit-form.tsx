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
import { formatRupiah } from "@/lib/utils/date";
import type { CabangOption } from "@/modules/cabang/queries";
import { editKasManual, type KasActionResult } from "../actions";
import type { ArusKasDTO } from "../queries";
import { METODE_KAS, TIPE_KAS } from "../schema";
import { RiwayatEditKasList } from "./riwayat-edit-kas-modal";

type FormState = {
  cabangId: string;
  tanggal: string;
  tipe: "MASUK" | "KELUAR";
  metodeKas: "TUNAI" | "REKENING";
  pemberi: string;
  penerima: string;
  nominal: string;
  keterangan: string;
  alasanEdit: string;
};

function ErrMsg({ errors, name }: { errors: Record<string, string>; name: string }) {
  const msg = errors[name];
  if (!msg) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{msg}</p>;
}

export function KasEditForm({
  item,
  onClose,
  cabangs,
}: {
  item: ArusKasDTO | null;
  onClose: () => void;
  cabangs?: CabangOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>({
    cabangId: "",
    tanggal: "",
    tipe: "MASUK",
    metodeKas: "TUNAI",
    pemberi: "",
    penerima: "",
    nominal: "",
    keterangan: "",
    alasanEdit: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorUmum, setErrorUmum] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setForm({
        cabangId: item.cabangId ?? cabangs?.[0]?.id ?? "",
        tanggal: item.tanggalInput,
        tipe: item.tipe,
        metodeKas: item.metodeKas,
        pemberi: item.pemberi === "—" ? "" : item.pemberi,
        penerima: item.penerima === "—" ? "" : item.penerima,
        nominal: String(item.nominal),
        keterangan: item.keterangan,
        alasanEdit: "",
      });
      setErrors({});
      setErrorUmum(null);
    }
  }, [item, cabangs]);

  if (!item) return null;

  const ubah = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));
  const err = (k: string) => (errors[k] ? "border-red-400" : "");

  const simpan = () =>
    startTransition(async () => {
      setErrors({});
      setErrorUmum(null);

      const res: KasActionResult = await editKasManual({
        id: item.id,
        cabangId: form.cabangId || undefined,
        tanggal: form.tanggal,
        tipe: form.tipe,
        metodeKas: form.metodeKas,
        pemberi: form.pemberi,
        penerima: form.penerima,
        nominal: form.nominal,
        keterangan: form.keterangan,
        alasanEdit: form.alasanEdit,
      });

      if (res.success) {
        onClose();
        router.refresh();
        return;
      }

      setErrors(res.fieldErrors ?? {});
      setErrorUmum(res.error ?? "Gagal menyimpan perubahan transaksi kas.");
    });

  return (
    <Dialog
      open={Boolean(item)}
      onClose={onClose}
      title={`Edit Kas Manual — ${item.nomorRef}`}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          Nilai saat ini:{" "}
          <strong className={item.tipe === "MASUK" ? "text-emerald-700" : "text-red-700"}>
            {item.tipe} {formatRupiah(item.nominal)}
          </strong>{" "}
          · {item.metodeKas === "REKENING" ? "Dompet Rekening" : "Dompet Tunai"} ·{" "}
          {item.tanggal}
        </div>

        {cabangs && cabangs.length > 0 && (
          <div>
            <Label htmlFor="edit-kas-cabang">Buku Kas Cabang *</Label>
            <Select
              id="edit-kas-cabang"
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
            <Label htmlFor="edit-kas-tanggal">Tanggal *</Label>
            <Input
              id="edit-kas-tanggal"
              type="date"
              value={form.tanggal}
              onChange={(e) => ubah({ tanggal: e.target.value })}
              className={cn(err("tanggal"))}
            />
            <ErrMsg errors={errors} name="tanggal" />
          </div>

          <div>
            <Label htmlFor="edit-kas-tipe">Tipe *</Label>
            <Select
              id="edit-kas-tipe"
              value={form.tipe}
              onChange={(e) => ubah({ tipe: e.target.value as "MASUK" | "KELUAR" })}
              className={cn(err("tipe"))}
            >
              {TIPE_KAS.map((t) => (
                <option key={t} value={t}>
                  {t === "MASUK" ? "MASUK (Pemasukan)" : "KELUAR (Pengeluaran)"}
                </option>
              ))}
            </Select>
            <ErrMsg errors={errors} name="tipe" />
          </div>

          <div className="col-span-2">
            <Label htmlFor="edit-kas-metode">Metode / Dompet *</Label>
            <Select
              id="edit-kas-metode"
              value={form.metodeKas}
              onChange={(e) =>
                ubah({ metodeKas: e.target.value as "TUNAI" | "REKENING" })
              }
              className={cn(err("metodeKas"))}
            >
              {METODE_KAS.map((m) => (
                <option key={m} value={m}>
                  {m === "TUNAI"
                    ? "Tunai (Dompet Tunai)"
                    : "Transfer (Dompet Rekening)"}
                </option>
              ))}
            </Select>
            <ErrMsg errors={errors} name="metodeKas" />
          </div>

          <div>
            <Label htmlFor="edit-kas-pemberi">Pemberi Dana *</Label>
            <Input
              id="edit-kas-pemberi"
              value={form.pemberi}
              onChange={(e) => ubah({ pemberi: e.target.value })}
              className={cn(err("pemberi"))}
            />
            <ErrMsg errors={errors} name="pemberi" />
          </div>

          <div>
            <Label htmlFor="edit-kas-penerima">Penerima Dana *</Label>
            <Input
              id="edit-kas-penerima"
              value={form.penerima}
              onChange={(e) => ubah({ penerima: e.target.value })}
              className={cn(err("penerima"))}
            />
            <ErrMsg errors={errors} name="penerima" />
          </div>

          <div className="col-span-2">
            <Label htmlFor="edit-kas-nominal">Nominal (Rp) *</Label>
            <Input
              id="edit-kas-nominal"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={form.nominal}
              onChange={(e) => ubah({ nominal: e.target.value })}
              className={cn(err("nominal"))}
            />
            <ErrMsg errors={errors} name="nominal" />
          </div>
        </div>

        <div>
          <Label htmlFor="edit-kas-keterangan">Keterangan *</Label>
          <Textarea
            id="edit-kas-keterangan"
            rows={2}
            value={form.keterangan}
            onChange={(e) => ubah({ keterangan: e.target.value })}
            className={cn(err("keterangan"))}
          />
          <ErrMsg errors={errors} name="keterangan" />
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3">
          <Label htmlFor="edit-kas-alasan" className="text-amber-950">
            Catatan / Alasan Edit (Wajib) *
          </Label>
          <Textarea
            id="edit-kas-alasan"
            rows={2}
            value={form.alasanEdit}
            onChange={(e) => ubah({ alasanEdit: e.target.value })}
            placeholder="Contoh: Salah ketik nominal di nota asli / seharusnya dibayar via Transfer..."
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

        {item.riwayatEdit.length > 0 && (
          <RiwayatEditKasList items={item.riwayatEdit} />
        )}
      </div>
    </Dialog>
  );
}
