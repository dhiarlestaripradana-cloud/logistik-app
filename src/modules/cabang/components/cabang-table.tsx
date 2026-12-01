"use client";

import { useActionState, useEffect, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Pencil } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { formatRupiah } from "@/lib/utils/date";
import type { ActionState } from "@/lib/action-state";
import { saveCabang, toggleCabangAktif } from "../actions";
import type { CabangDTO } from "../queries";

function CabangFormModal({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial: CabangDTO | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    saveCabang,
    null
  );

  useEffect(() => {
    if (state?.success) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? `Edit Cabang — ${initial.nama}` : "Tambah Cabang Baru"}
    >
      <form action={formAction} className="space-y-4" key={initial?.id ?? "new"}>
        <input type="hidden" name="id" value={initial?.id ?? ""} />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="kode">Kode Cabang *</Label>
            <Input
              id="kode"
              name="kode"
              defaultValue={initial?.kode}
              placeholder="Contoh: BKS, SLO, SBY"
              required
            />
          </div>
          <div>
            <Label htmlFor="nama">Nama Cabang *</Label>
            <Input
              id="nama"
              name="nama"
              defaultValue={initial?.nama}
              placeholder="Contoh: Solo"
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="alamat">Alamat Cabang (opsional)</Label>
          <Textarea
            id="alamat"
            name="alamat"
            defaultValue={initial?.alamat ?? ""}
            placeholder="Alamat gudang / kantor cabang..."
          />
        </div>

        <div>
          <Label htmlFor="tambahanOngkirPerSatuan">
            Tambahan Ongkir Katalog (Rp / Satuan)
          </Label>
          <Input
            id="tambahanOngkirPerSatuan"
            name="tambahanOngkirPerSatuan"
            type="number"
            min={0}
            step="any"
            defaultValue={initial?.tambahanOngkirPerSatuan ?? 0}
            placeholder="0 untuk Pusat (Bekasi), mis. 750 untuk Solo"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Tambahan ongkir dari pusat yang otomatis melebur ke harga jual Katalog
            &amp; Surat Penawaran untuk cabang ini. Isi 0 untuk pusat (Bekasi).
          </p>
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
            {pending ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function CabangTable({ data }: { data: CabangDTO[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CabangDTO | null>(null);

  const columns: ColumnDef<CabangDTO, unknown>[] = [
    {
      accessorKey: "kode",
      header: "Kode",
      cell: ({ row }) => (
        <span className="font-mono text-xs font-semibold text-slate-800">
          {row.original.kode}
        </span>
      ),
    },
    {
      accessorKey: "nama",
      header: "Nama Cabang",
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-slate-900">{row.original.nama}</div>
          {row.original.alamat && (
            <div className="text-xs text-slate-500">{row.original.alamat}</div>
          )}
        </div>
      ),
    },
    {
      accessorKey: "tambahanOngkirPerSatuan",
      header: "Ongkir Katalog",
      cell: ({ row }) =>
        row.original.tambahanOngkirPerSatuan > 0 ? (
          <span className="font-mono text-xs font-semibold text-amber-700">
            +{formatRupiah(row.original.tambahanOngkirPerSatuan)}/satuan
          </span>
        ) : (
          <span className="text-xs text-slate-400">Rp 0 (Pusat)</span>
        ),
    },
    {
      accessorKey: "jumlahAdmin",
      header: "Akun Terkait",
      cell: ({ row }) => `${row.original.jumlahAdmin} akun`,
    },
    {
      accessorKey: "jumlahPerjalanan",
      header: "Total SJ",
      cell: ({ row }) => `${row.original.jumlahPerjalanan} trip`,
    },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) => (
        <Badge level={row.original.isActive ? "HIJAU" : "ABU"}>
          {row.original.isActive ? "Aktif" : "Nonaktif"}
        </Badge>
      ),
    },
    {
      id: "aksi",
      header: "Aksi",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditing(row.original);
              setOpen(true);
            }}
          >
            <Pencil size={13} /> Edit
          </Button>
          <form action={toggleCabangAktif.bind(null, row.original.id)}>
            <ConfirmSubmitButton
              message={
                row.original.isActive
                  ? `Nonaktifkan cabang ${row.original.nama}? Data transaksi lama tetap utuh.`
                  : `Aktifkan kembali cabang ${row.original.nama}?`
              }
              variant={row.original.isActive ? "destructive" : "outline"}
            >
              {row.original.isActive ? "Nonaktifkan" : "Aktifkan"}
            </ConfirmSubmitButton>
          </form>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus size={16} /> Tambah Cabang
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari kode, nama cabang, alamat..."
      />

      <CabangFormModal
        open={open}
        onClose={() => setOpen(false)}
        initial={editing}
      />
    </div>
  );
}
