"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { History, Pencil, Plus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/date";
import type { CabangOption } from "@/modules/cabang/queries";
import { RiwayatEditKasModal } from "@/modules/kas/components/riwayat-edit-kas-modal";
import type { OperasionalDTO } from "../queries";
import { PengeluaranForm } from "./operasional-form";
import {
  OperasionalEditForm,
  type OperasionalEditTarget,
} from "./operasional-edit-form";

export function OperasionalClient({
  data,
  isSuperAdmin = false,
  showCabangColumn = false,
  cabangs,
  defaultCabangId,
  lockedCabangNama,
}: {
  data: OperasionalDTO[];
  isSuperAdmin?: boolean;
  showCabangColumn?: boolean;
  cabangs?: CabangOption[];
  defaultCabangId?: string;
  lockedCabangNama?: string | null;
}) {
  const [pengeluaranOpen, setPengeluaranOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<OperasionalEditTarget | null>(
    null
  );
  const [riwayatItem, setRiwayatItem] = useState<OperasionalDTO | null>(null);

  const bukaEdit = (o: OperasionalDTO) => {
    if (!isSuperAdmin) return;
    setEditTarget({
      operasionalId: o.id,
      nomorRef: o.nomorRef,
      cabangId: o.cabangId,
      tanggal: o.tanggal,
      tanggalInput: o.tanggalInput,
      metodeKas: o.metodeKas,
      keterangan: o.keterangan,
      penerima: o.penerima,
      jumlah: o.jumlah,
      hargaSatuan: o.hargaSatuan,
      totalHarga: o.totalHarga,
      riwayatEdit: o.riwayatEdit,
    });
  };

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
      cell: ({ row }) => {
        const edits = row.original.riwayatEdit;
        const latestEdit = edits[0];
        return (
          <div className="max-w-[260px]">
            <span className="block truncate" title={row.original.keterangan}>
              {row.original.keterangan}
            </span>
            {edits.length > 0 && (
              <button
                type="button"
                onClick={() => setRiwayatItem(row.original)}
                title={`Diedit oleh ${latestEdit.editedByNama} (${latestEdit.createdAtLabel}): ${latestEdit.alasanEdit}`}
                className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <History size={11} />
                Diedit ({edits.length}x)
              </button>
            )}
          </div>
        );
      },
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
      cell: ({ row }) =>
        isSuperAdmin ? (
          <button
            type="button"
            onClick={() => bukaEdit(row.original)}
            title="Klik untuk edit pengeluaran operasional (khusus Super Admin)"
            className="group inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-800 hover:underline"
          >
            <span>− {formatRupiah(row.original.totalHarga)}</span>
            <Pencil
              size={12}
              className="text-red-500 opacity-70 transition group-hover:opacity-100"
            />
          </button>
        ) : (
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isSuperAdmin ? (
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Tip Super Admin:</span>{" "}
            Klik angka pada kolom <b>Total</b> untuk mengedit pengeluaran (otomatis
            sinkron dengan Buku Kas Umum).
          </p>
        ) : (
          <div />
        )}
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

      {isSuperAdmin && (
        <OperasionalEditForm
          target={editTarget}
          onClose={() => setEditTarget(null)}
          cabangs={cabangs}
        />
      )}

      {riwayatItem && (
        <RiwayatEditKasModal
          open={Boolean(riwayatItem)}
          onClose={() => setRiwayatItem(null)}
          nomorRef={riwayatItem.nomorRef}
          keterangan={riwayatItem.keterangan}
          items={riwayatItem.riwayatEdit}
        />
      )}
    </div>
  );
}
