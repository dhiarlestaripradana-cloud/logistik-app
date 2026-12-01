"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  JENIS_KELAMIN,
  JENIS_SIM,
  type DriverPayload,
} from "@/modules/driver/schema";
import { saveSales, type SalesActionResult } from "../actions";
import type { SalesDTO } from "../queries";

const jkLabel: Record<string, string> = {
  LAKI_LAKI: "Laki-laki",
  PEREMPUAN: "Perempuan",
};

type SimRow = { noSim: string; jenisSim: string; masaBerlakuSim: string };

type FormState = {
  nama: string;
  username: string;
  password: string;
  telepon: string;
  jenisKelamin: string;
  tempatLahir: string;
  tanggalLahir: string;
  alamat: string;
  sims: SimRow[];
};

const KOSONG: FormState = {
  nama: "",
  username: "",
  password: "",
  telepon: "",
  jenisKelamin: "LAKI_LAKI",
  tempatLahir: "",
  tanggalLahir: "",
  alamat: "",
  sims: [],
};

function dariInitial(initial: SalesDTO | null): FormState {
  if (!initial) return KOSONG;
  return {
    nama: initial.nama,
    username: initial.username,
    password: "",
    telepon: initial.telepon ?? "",
    jenisKelamin: initial.jenisKelamin ?? "LAKI_LAKI",
    tempatLahir: initial.tempatLahir ?? "",
    tanggalLahir: initial.tanggalLahir ?? "",
    alamat: initial.alamat ?? "",
    sims: initial.sims.map((s) => ({
      noSim: s.noSim,
      jenisSim: s.jenisSim,
      masaBerlakuSim: s.masaBerlakuSim,
    })),
  };
}

function ErrMsg({ errors, name }: { errors: Record<string, string>; name: string }) {
  const msg = errors[name];
  if (!msg) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{msg}</p>;
}

export function SalesForm({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial: SalesDTO | null;
}) {
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState<FormState>(KOSONG);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorUmum, setErrorUmum] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(dariInitial(initial));
      setErrors({});
      setErrorUmum(null);
    }
  }, [initial, open]);

  const ubah = (patch: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...patch }));
  };
  const ubahSim = (i: number, patch: Partial<SimRow>) =>
    setForm((f) => ({
      ...f,
      sims: f.sims.map((r, idx) => (idx === i ? { ...r, ...patch } : r)),
    }));

  const simpan = () =>
    startTransition(async () => {
      setErrors({});
      setErrorUmum(null);

      const payload: DriverPayload = {
        id: initial?.id,
        nama: form.nama,
        username: form.username,
        password: form.password,
        telepon: form.telepon,
        jenisKelamin: form.jenisKelamin as DriverPayload["jenisKelamin"],
        tempatLahir: form.tempatLahir,
        tanggalLahir: form.tanggalLahir,
        alamat: form.alamat,
        sims: form.sims.map((s) => ({
          noSim: s.noSim,
          jenisSim: s.jenisSim as DriverPayload["sims"][number]["jenisSim"],
          masaBerlakuSim: s.masaBerlakuSim,
        })),
      };

      const res: SalesActionResult = await saveSales(payload);
      if (res.success) {
        onClose();
        return;
      }
      if (res.fieldErrors) setErrors(res.fieldErrors);
      if (res.error) setErrorUmum(res.error);
    });

  const errCls = (name: string) =>
    errors[name] ? "border-red-500 focus:border-red-600 focus:ring-red-500" : "";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? `Edit Akun Sales — ${initial.nama}` : "Tambah Akun Sales"}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          simpan();
        }}
        className="space-y-4"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="s_nama">Nama Lengkap *</Label>
            <Input
              id="s_nama"
              value={form.nama}
              onChange={(e) => ubah({ nama: e.target.value })}
              placeholder="Contoh: Hendra Wijaya"
              className={errCls("nama")}
            />
            <ErrMsg errors={errors} name="nama" />
          </div>
          <div>
            <Label htmlFor="s_username">Username Login *</Label>
            <Input
              id="s_username"
              value={form.username}
              onChange={(e) => ubah({ username: e.target.value })}
              readOnly={Boolean(initial)}
              placeholder="Contoh: saleshendra"
              className={cn(initial ? "bg-slate-100" : "", errCls("username"))}
            />
            <ErrMsg errors={errors} name="username" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="s_password">
              Password {initial ? "(kosongkan bila tetap)" : "*"}
            </Label>
            <Input
              id="s_password"
              type="password"
              value={form.password}
              onChange={(e) => ubah({ password: e.target.value })}
              placeholder="Minimal 6 karakter"
              className={errCls("password")}
            />
            <ErrMsg errors={errors} name="password" />
          </div>
          <div>
            <Label htmlFor="s_telepon">No. Telepon / WA</Label>
            <Input
              id="s_telepon"
              value={form.telepon}
              onChange={(e) => ubah({ telepon: e.target.value })}
              placeholder="0812..."
              className={errCls("telepon")}
            />
            <ErrMsg errors={errors} name="telepon" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="s_jk">Jenis Kelamin *</Label>
            <Select
              id="s_jk"
              value={form.jenisKelamin}
              onChange={(e) => ubah({ jenisKelamin: e.target.value })}
              className={errCls("jenisKelamin")}
            >
              {JENIS_KELAMIN.map((j) => (
                <option key={j} value={j}>
                  {jkLabel[j]}
                </option>
              ))}
            </Select>
            <ErrMsg errors={errors} name="jenisKelamin" />
          </div>
          <div>
            <Label htmlFor="s_tl">Tempat Lahir</Label>
            <Input
              id="s_tl"
              value={form.tempatLahir}
              onChange={(e) => ubah({ tempatLahir: e.target.value })}
              placeholder="Contoh: Bekasi"
            />
          </div>
          <div>
            <Label htmlFor="s_tgl">Tanggal Lahir</Label>
            <Input
              id="s_tgl"
              type="date"
              value={form.tanggalLahir}
              onChange={(e) => ubah({ tanggalLahir: e.target.value })}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="s_alamat">Alamat Lengkap</Label>
          <Textarea
            id="s_alamat"
            rows={2}
            value={form.alamat}
            onChange={(e) => ubah({ alamat: e.target.value })}
            placeholder="Alamat domisili sales..."
          />
        </div>

        {/* Multi-SIM (identik dengan Driver) */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                Data SIM (Opsional · Bisa Lebih dari 1)
              </div>
              <p className="text-[11px] text-slate-500">
                Sama seperti Driver — sistem akan memantau masa berlaku SIM secara otomatis.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={form.sims.length >= 6}
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  sims: [...f.sims, { noSim: "", jenisSim: "A", masaBerlakuSim: "" }],
                }))
              }
            >
              <Plus size={13} /> Tambah SIM
            </Button>
          </div>

          {form.sims.map((sim, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <Label className="text-[11px]">No. SIM *</Label>
                <Input
                  value={sim.noSim}
                  onChange={(e) => ubahSim(idx, { noSim: e.target.value })}
                  placeholder="Nomor SIM"
                  className={errCls(`sims.${idx}.noSim`)}
                />
                <ErrMsg errors={errors} name={`sims.${idx}.noSim`} />
              </div>
              <div className="sm:col-span-3">
                <Label className="text-[11px]">Jenis *</Label>
                <Select
                  value={sim.jenisSim}
                  onChange={(e) => ubahSim(idx, { jenisSim: e.target.value })}
                  className={errCls(`sims.${idx}.jenisSim`)}
                >
                  {JENIS_SIM.map((j) => (
                    <option key={j} value={j}>
                      SIM {j.replace("_", " ")}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-4">
                <Label className="text-[11px]">Berlaku s/d *</Label>
                <Input
                  type="date"
                  value={sim.masaBerlakuSim}
                  onChange={(e) => ubahSim(idx, { masaBerlakuSim: e.target.value })}
                  className={errCls(`sims.${idx}.masaBerlakuSim`)}
                />
                <ErrMsg errors={errors} name={`sims.${idx}.masaBerlakuSim`} />
              </div>
              <div className="flex items-end justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      sims: f.sims.filter((_, i) => i !== idx),
                    }))
                  }
                  className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                  aria-label="Hapus baris SIM"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {errorUmum && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorUmum}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Menyimpan..." : "Simpan Akun Sales"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
