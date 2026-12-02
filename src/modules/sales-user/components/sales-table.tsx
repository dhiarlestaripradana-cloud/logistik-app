"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus, Pencil, Printer } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { toggleSalesAktif } from "../actions";
import type { SalesDTO } from "../queries";
import { SalesForm } from "./sales-form";

export function SalesTable({ data }: { data: SalesDTO[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SalesDTO | null>(null);

  const columns: ColumnDef<SalesDTO, unknown>[] = [
    {
      accessorKey: "nama",
      header: "Sales",
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-slate-900">{row.original.nama}</div>
          <div className="text-xs text-slate-500">
            @{row.original.username}
            {row.original.telepon ? ` · ${row.original.telepon}` : ""}
          </div>
          <span className="mt-1 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
            Global (Lintas Cabang)
          </span>
        </div>
      ),
    },
    {
      id: "biodata",
      header: "Biodata",
      accessorFn: (r) => `${r.tempatLahir ?? ""} ${r.alamat ?? ""}`,
      cell: ({ row }) => (
        <div className="text-xs text-slate-600">
          <div>
            {row.original.jenisKelamin === "PEREMPUAN" ? "Perempuan" : "Laki-laki"}
            {row.original.tempatLahir ? ` · ${row.original.tempatLahir}` : ""}
            {row.original.tanggalLahir ? `, ${row.original.tanggalLahir}` : ""}
          </div>
          {row.original.alamat && (
            <div className="mt-0.5 line-clamp-1 text-slate-400">
              {row.original.alamat}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "sims",
      header: "SIM & Masa Berlaku",
      accessorFn: (r) => r.sims.map((s) => `${s.jenisSim} ${s.noSim}`).join(" "),
      cell: ({ row }) =>
        row.original.sims.length === 0 ? (
          <span className="text-xs text-slate-400">Belum ada SIM</span>
        ) : (
          <div className="space-y-1">
            {row.original.sims.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-mono font-semibold text-slate-800">
                  SIM {s.jenisSim.replace("_", " ")} ({s.noSim})
                </span>
                <Badge level={s.alert.level}>{s.alert.label}</Badge>
              </div>
            ))}
          </div>
        ),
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
          <form action={toggleSalesAktif.bind(null, row.original.id)}>
            <ConfirmSubmitButton
              message={
                row.original.isActive
                  ? `Nonaktifkan akun sales ${row.original.nama}? Riwayat kunjungan tetap aman.`
                  : `Aktifkan kembali akun sales ${row.original.nama}?`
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
      <div className="flex flex-wrap justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => window.open("/api/pdf/master-sales", "_blank")}
          className="flex items-center gap-2"
        >
          <Printer size={16} /> Cetak PDF Sales
        </Button>
        <Button
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus size={16} /> Tambah Sales
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari nama, username, telepon, atau nomor SIM sales..."
      />

      <SalesForm open={open} onClose={() => setOpen(false)} initial={editing} />
    </div>
  );
}
