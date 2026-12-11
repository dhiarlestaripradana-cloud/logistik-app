"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { History, Pencil, Plus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/date";
import type { CabangOption } from "@/modules/cabang/queries";
import {
  OperasionalEditForm,
  type OperasionalEditTarget,
} from "@/modules/operasional-lain/components/operasional-edit-form";
import type { ArusKasDTO } from "../queries";
import { KasManualForm } from "./kas-form";
import { KasEditForm } from "./kas-edit-form";
import { RiwayatEditKasModal } from "./riwayat-edit-kas-modal";

const sumberLabel: Record<
  ArusKasDTO["sumber"],
  { text: string; level: "ABU" | "BIRU" | "KUNING" }
> = {
  MANUAL: { text: "Manual", level: "ABU" },
  OPERASIONAL: { text: "Operasional Kantor", level: "BIRU" },
  TRIP: { text: "Settlement Trip", level: "KUNING" },
};

export function KasClient({
  data,
  canInputManual = true,
  isSuperAdmin = false,
  showCabangColumn = false,
  cabangs,
  defaultCabangId,
  lockedCabangNama,
}: {
  data: ArusKasDTO[];
  canInputManual?: boolean;
  isSuperAdmin?: boolean;
  showCabangColumn?: boolean;
  cabangs?: CabangOption[];
  defaultCabangId?: string;
  lockedCabangNama?: string | null;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editKasItem, setEditKasItem] = useState<ArusKasDTO | null>(null);
  const [editOpTarget, setEditOpTarget] = useState<OperasionalEditTarget | null>(
    null
  );
  const [riwayatItem, setRiwayatItem] = useState<ArusKasDTO | null>(null);

  const bukaEdit = (row: ArusKasDTO) => {
    if (!isSuperAdmin) return;
    if (row.sumber === "MANUAL") {
      setEditKasItem(row);
      return;
    }
    if (row.sumber === "OPERASIONAL" && row.operasionalData) {
      setEditOpTarget({
        operasionalId: row.operasionalData.id,
        nomorRef: row.nomorRef,
        cabangId: row.cabangId,
        tanggal: row.tanggal,
        tanggalInput: row.tanggalInput,
        metodeKas: row.metodeKas,
        keterangan: row.keterangan,
        penerima: row.penerima,
        jumlah: row.operasionalData.jumlah,
        hargaSatuan: row.operasionalData.hargaSatuan,
        totalHarga: row.operasionalData.totalHarga,
        riwayatEdit: row.riwayatEdit,
      });
    }
  };

  const canEditRow = (r: ArusKasDTO) =>
    isSuperAdmin &&
    (r.sumber === "MANUAL" ||
      (r.sumber === "OPERASIONAL" && Boolean(r.operasionalData)));

  const columns: ColumnDef<ArusKasDTO, unknown>[] = [
    {
      accessorKey: "nomorRef",
      header: "No. Ref",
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
          } as ColumnDef<ArusKasDTO, unknown>,
        ]
      : []),
    { accessorKey: "tanggal", header: "Tanggal" },
    {
      id: "metodeKas",
      accessorFn: (r) =>
        r.metodeKas === "REKENING" ? "Transfer Rekening" : "Tunai Cash",
      header: "Dompet",
      cell: ({ row }) =>
        row.original.metodeKas === "REKENING" ? (
          <Badge level="BIRU">Transfer (Rekening)</Badge>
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
            <div className="truncate" title={row.original.keterangan}>
              {row.original.keterangan}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <Badge level={sumberLabel[row.original.sumber].level}>
                {sumberLabel[row.original.sumber].text}
              </Badge>
              {edits.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRiwayatItem(row.original)}
                  title={`Diedit oleh ${latestEdit.editedByNama} (${latestEdit.createdAtLabel}): ${latestEdit.alasanEdit}`}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100"
                >
                  <History size={11} />
                  Diedit ({edits.length}x)
                </button>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: "pihak",
      accessorFn: (r) => `${r.pemberi} ${r.penerima}`,
      header: "Pemberi → Penerima",
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="text-slate-500">{row.original.pemberi}</div>
          <div className="font-medium text-slate-700">
            → {row.original.penerima}
          </div>
        </div>
      ),
    },
    {
      id: "masuk",
      header: "Masuk (Debit)",
      cell: ({ row }) => {
        if (row.original.tipe !== "MASUK") {
          return <span className="text-slate-300">—</span>;
        }
        if (canEditRow(row.original)) {
          return (
            <button
              type="button"
              onClick={() => bukaEdit(row.original)}
              title="Klik untuk edit pemasukan (khusus Super Admin)"
              className="group inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-semibold text-emerald-600 transition hover:bg-emerald-50 hover:text-emerald-800 hover:underline"
            >
              <span>{formatRupiah(row.original.nominal)}</span>
              <Pencil
                size={12}
                className="text-emerald-500 opacity-70 transition group-hover:opacity-100"
              />
            </button>
          );
        }
        return (
          <span className="font-semibold text-emerald-600">
            {formatRupiah(row.original.nominal)}
          </span>
        );
      },
    },
    {
      id: "keluar",
      header: "Keluar (Kredit)",
      cell: ({ row }) => {
        if (row.original.tipe !== "KELUAR") {
          return <span className="text-slate-300">—</span>;
        }
        if (canEditRow(row.original)) {
          return (
            <button
              type="button"
              onClick={() => bukaEdit(row.original)}
              title={
                row.original.sumber === "OPERASIONAL"
                  ? "Klik untuk edit pengeluaran Operasional Kantor (sinkron dengan Buku Kas)"
                  : "Klik untuk edit pengeluaran (khusus Super Admin)"
              }
              className="group inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 font-semibold text-red-600 transition hover:bg-red-50 hover:text-red-800 hover:underline"
            >
              <span>{formatRupiah(row.original.nominal)}</span>
              <Pencil
                size={12}
                className="text-red-500 opacity-70 transition group-hover:opacity-100"
              />
            </button>
          );
        }
        return (
          <span className="font-semibold text-red-600">
            {formatRupiah(row.original.nominal)}
          </span>
        );
      },
    },
    {
      accessorKey: "saldoSesudah",
      header: showCabangColumn ? "Saldo Cabang" : "Saldo",
      cell: ({ row }) => (
        <span className="font-medium">
          {formatRupiah(row.original.saldoSesudah)}
        </span>
      ),
    },
    { accessorKey: "dibuatOleh", header: "Dicatat oleh" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isSuperAdmin ? (
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Tip Super Admin:</span>{" "}
            Klik angka pada kolom <b>Masuk</b> atau <b>Keluar</b> (untuk baris{" "}
            <i>Manual</i> &amp; <i>Operasional Kantor</i>) untuk mengedit transaksi.
            Baris <i>Settlement Trip</i> terkunci mengikuti Surat Jalan.
          </p>
        ) : (
          <div />
        )}
        {canInputManual && (
          <Button onClick={() => setFormOpen(true)}>
            <Plus size={16} /> Input Kas Manual
          </Button>
        )}
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari no. ref, cabang, keterangan, pemberi, penerima..."
      />

      {canInputManual && (
        <KasManualForm
          open={formOpen}
          onClose={() => setFormOpen(false)}
          cabangs={cabangs}
          defaultCabangId={defaultCabangId}
          lockedCabangNama={lockedCabangNama}
        />
      )}

      {isSuperAdmin && (
        <>
          <KasEditForm
            item={editKasItem}
            onClose={() => setEditKasItem(null)}
            cabangs={cabangs}
          />
          <OperasionalEditForm
            target={editOpTarget}
            onClose={() => setEditOpTarget(null)}
            cabangs={cabangs}
          />
        </>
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
