"use client";

import { useActionState, useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";
import {
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  type PermissionKey,
} from "@/lib/permissions";
import type { CabangOption } from "@/modules/cabang/queries";
import { saveAdminUser } from "../actions";
import type { AdminUserDTO } from "../queries";

const GROUPS = [
  "Operasional & Logistik",
  "Keuangan & Kas",
  "Master Data (Global)",
  "B2B Kimia & Penawaran",
] as const;

export function AdminUserForm({
  open,
  onClose,
  initial,
  cabangs,
}: {
  open: boolean;
  onClose: () => void;
  initial: AdminUserDTO | null;
  cabangs: CabangOption[];
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveAdminUser,
    null
  );

  const [selected, setSelected] = useState<Set<PermissionKey>>(
    () => new Set(initial?.allowedMenus ?? [])
  );

  useEffect(() => {
    setSelected(new Set(initial?.allowedMenus ?? []));
  }, [initial, open]);

  useEffect(() => {
    if (state?.success) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const togglePerm = (key: PermissionKey) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        // Jika izin lihat Buku Kas dilepas, lepas juga Input Kas Manual
        if (key === "kas") next.delete("kas_manual");
      } else {
        next.add(key);
        // Jika Input Kas Manual dicentang, otomatis centang Buku Kas
        if (key === "kas_manual") next.add("kas");
      }
      return next;
    });
  };

  const applyPreset = (keys: PermissionKey[]) => setSelected(new Set(keys));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? `Edit Akun — ${initial.nama}` : "Tambah Akun Admin Baru"}
    >
      <form action={formAction} className="space-y-5" key={initial?.id ?? "new"}>
        <input type="hidden" name="id" value={initial?.id ?? ""} />

        {/* Bagian 1: Akun, Role & Cabang */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            1. Identitas Akun &amp; Cakupan Cabang
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="nama">Nama Lengkap *</Label>
              <Input
                id="nama"
                name="nama"
                defaultValue={initial?.nama}
                placeholder="Contoh: Rina Sari"
                required
              />
            </div>
            <div>
              <Label htmlFor="namaRole">Nama Role / Jabatan *</Label>
              <Input
                id="namaRole"
                name="namaRole"
                defaultValue={initial?.namaRole}
                placeholder="Contoh: Admin Solo / Admin Penawaran"
                required
              />
            </div>
            <div>
              <Label htmlFor="username">Username Login *</Label>
              <Input
                id="username"
                name="username"
                defaultValue={initial?.username}
                placeholder="adminsolo"
                required
              />
            </div>
            <div>
              <Label htmlFor="password">
                {initial ? "Password Baru (kosongkan jika tetap)" : "Password Login *"}
              </Label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder={initial ? "••••••••" : "Minimal 6 karakter"}
                required={!initial}
              />
            </div>
            <div>
              <Label htmlFor="cabangId">Cakupan Cabang</Label>
              <Select
                id="cabangId"
                name="cabangId"
                defaultValue={initial?.cabangId ?? ""}
              >
                <option value="">Semua Cabang (Pusat / Global)</option>
                {cabangs.map((c) => (
                  <option key={c.id} value={c.id}>
                    Khusus Cabang {c.nama} ({c.kode})
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-xs text-slate-400">
                Pilih cabang spesifik (mis. Solo) agar data SJ, Kas &amp; Operasional terkunci ke cabang itu saja.
              </p>
            </div>
            <div>
              <Label htmlFor="telepon">No. Telepon / WA</Label>
              <Input
                id="telepon"
                name="telepon"
                defaultValue={initial?.telepon ?? ""}
                placeholder="0812xxxxxxxx"
              />
            </div>
          </div>
        </div>

        {/* Bagian 2: Biodata & NIK KTP */}
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            2. Biodata &amp; KTP
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="nik">Nomor KTP (NIK)</Label>
              <Input
                id="nik"
                name="nik"
                defaultValue={initial?.nik ?? ""}
                placeholder="16 digit NIK KTP"
                maxLength={25}
              />
            </div>
            <div>
              <Label htmlFor="jenisKelamin">Jenis Kelamin</Label>
              <Select
                id="jenisKelamin"
                name="jenisKelamin"
                defaultValue={initial?.jenisKelamin ?? ""}
              >
                <option value="">— Pilih —</option>
                <option value="LAKI_LAKI">Laki-laki</option>
                <option value="PEREMPUAN">Perempuan</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="tempatLahir">Tempat Lahir</Label>
              <Input
                id="tempatLahir"
                name="tempatLahir"
                defaultValue={initial?.tempatLahir ?? ""}
                placeholder="Contoh: Surakarta"
              />
            </div>
            <div>
              <Label htmlFor="tanggalLahir">Tanggal Lahir</Label>
              <Input
                id="tanggalLahir"
                name="tanggalLahir"
                type="date"
                defaultValue={initial?.tanggalLahir ?? ""}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="alamat">Alamat Lengkap</Label>
            <Textarea
              id="alamat"
              name="alamat"
              defaultValue={initial?.alamat ?? ""}
              placeholder="Alamat domisili sesuai KTP..."
            />
          </div>
        </div>

        {/* Bagian 3: Checkbox Pilih Tools / Fitur Dinamis */}
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              3. Pilih Tools / Menu yang Diizinkan ({selected.size} dipilih) *
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  applyPreset([
                    "perjalanan",
                    "verifikasi",
                    "sj_eksternal",
                    "kas",
                    "kas_manual",
                    "operasional",
                  ])
                }
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Preset Admin Cabang
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset([
                    "customer",
                    "katalog_harga",
                    "penawaran",
                  ])
                }
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Preset Admin Penawaran
              </button>
              <button
                type="button"
                onClick={() => applyPreset([...PERMISSION_KEYS])}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={() => applyPreset([])}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
              >
                Kosongkan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {GROUPS.map((group) => {
              const items = PERMISSION_CATALOG.filter((p) => p.group === group);
              return (
                <div
                  key={group}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    {group}
                  </div>
                  <div className="space-y-2">
                    {items.map((item) => {
                      const checked = selected.has(item.key);
                      return (
                        <label
                          key={item.key}
                          className="flex cursor-pointer items-start gap-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            name="allowedMenus"
                            value={item.key}
                            checked={checked}
                            onChange={() => togglePerm(item.key)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                          />
                          <span>
                            <span className="font-medium text-slate-800">
                              {item.label}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {item.deskripsi}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {state?.error && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Menyimpan..." : "Simpan Akun"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
