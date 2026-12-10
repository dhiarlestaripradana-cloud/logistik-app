"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/date";
import type { CabangOption } from "@/modules/cabang/queries";
import type { OperasionalDTO } from "../queries";
import { PengeluaranForm } from "./operasional-form";

export function OperasionalClient({
  data,
  showCabangColumn = false,
  cabangs,
  defaultCabangId,
  lockedCabangNama,
}: {
  data: OperasionalDTO[];
  showCabangColumn?: boolean;
  cabangs?: CabangOption[];
  defaultCabangId?: string;
  lockedCabangNama?: string | null;
}) {
  const [pengeluaranOpen, setPengeluaranOpen] = useState(false);

  const columns: ColumnDef<OperasionalDTO, unknown>[] = [
    {
      accessorKey: "nomorRef",
      header: "No. Ref Kas",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-slate-600">
          {row.original.nomorRef}
        </span>
      ),
    },
    ...(showCabangColumn
      ? [
          {
            accessorKey: "cabangNama",
            header: "Cabang",
            cell: ({ row }) => (
              <Badge level="BIRU">{row.original.cabangNama}</Badge>
            ),
          } as ColumnDef<OperasionalDTO, unknown>,
        ]
      : []),
    { accessorKey: "tanggal", header: "Tanggal" },
    {
      id: "metodeKas",
      accessorFn: (r) =>
        r.metodeKas === "REKENING" ? "Transfer Rekening" : "Tunai",
      header: "Metode",
      cell: ({ row }) =>
        row.original.metodeKas === "REKENING" ? (
          <Badge level="BIRU">Transfer</Badge>
        ) : (
          <Badge level="HIJAU">Tunai</Badge>
        ),
    },
    {
      accessorKey: "keterangan",
      header: "Keterangan",
      cell: ({ row }) => (
        <span className="block max-w-[260px] truncate" title={row.original.keterangan}>
          {row.original.keterangan}
        </span>
      ),
    },
    {
      accessorKey: "jumlah",
      header: "Qty",
      cell: ({ row }) => row.original.jumlah.toLocaleString("id-ID"),
    },
    {
      accessorKey: "hargaSatuan",
      header: "Harga Satuan",
      cell: ({ row }) => formatRupiah(row.original.hargaSatuan),
    },
    {
      accessorKey: "totalHarga",
      header: "Total",
      cell: ({ row }) => (
        <span className="font-semibold text-red-600">
          − {formatRupiah(row.original.totalHarga)}
        </span>
      ),
    },
    { accessorKey: "penerima", header: "Penerima" },
    { accessorKey: "penginput", header: "Diinput oleh" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={() => setPengeluaranOpen(true)}>
          <Plus size={16} /> Catat Pengeluaran
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari keterangan, cabang, penerima, no. ref..."
      />

      <PengeluaranForm
        open={pengeluaranOpen}
        onClose={() => setPengeluaranOpen(false)}
        cabangs={cabangs}
        defaultCabangId={defaultCabangId}
        lockedCabangNama={lockedCabangNama}
      />
    </div>
  );
}
