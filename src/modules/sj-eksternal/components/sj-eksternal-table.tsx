"use client";

import { useState, useTransition } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Printer } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  buildDateSearchHaystack,
  matchDateQueryStrict,
  matchTokens,
} from "@/lib/utils/search";
import { tandaiKembali } from "../actions";
import { KATEGORI_LABEL } from "../schema";
import type { CustomerOpsiEksternal, SjEksternalRow } from "../queries";
import { SjEksternalForm } from "./sj-eksternal-form";
import type { CabangOption } from "@/modules/cabang/queries";

export function SjEksternalClient({
  data,
  customers,
  showCabangFilter = false,
  cabangs,
  lockedCabangNama,
}: {
  data: SjEksternalRow[];
  customers: CustomerOpsiEksternal[];
  showCabangFilter?: boolean;
  cabangs?: CabangOption[];
  lockedCabangNama?: string | null;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [fCabang, setFCabang] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fKategori, setFKategori] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const cabangOpts = [
    ...new Map(
      data
        .filter((d) => d.cabangId)
        .map((d) => [d.cabangId!, d.cabangNama])
    ).entries(),
  ];

  const filtered = data.filter(
    (d) =>
      (!fCabang || d.cabangId === fCabang) &&
      (!fStatus || d.status === fStatus) &&
      (!fKategori || d.kategoriPengirim === fKategori)
  );

  const accKembali = (row: SjEksternalRow) =>
    startTransition(async () => {
      if (!window.confirm(`Tandai ${row.nomorSj} sudah kembali (ACC)?`)) return;
      const res = await tandaiKembali(row.id);
      if (res?.error) {
        window.alert(res.error);
        return;
      }
      router.refresh();
    });

  const columns: ColumnDef<SjEksternalRow, unknown>[] = [
    {
      id: "nomorSj",
      accessorFn: (r) => `${r.nomorSj} ${r.cabangNama} ${r.tanggal} ${r.tanggalISO}`,
      header: "No. SJ Eksternal",
      cell: ({ row }) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-slate-900">
              {row.original.nomorSj}
            </span>
            {showCabangFilter && (
              <Badge level="BIRU">{row.original.cabangNama}</Badge>
            )}
          </div>
          <div className="text-xs text-slate-500">{row.original.tanggal}</div>
        </div>
      ),
    },
    {
      id: "kategoriPengirim",
      accessorFn: (r) =>
        `${r.namaPengirim} ${r.kategoriPengirim} ${KATEGORI_LABEL[r.kategoriPengirim] ?? ""}`,
      header: "Pengirim",
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.namaPengirim}</div>
          <Badge level="BIRU" className="mt-1">
            {KATEGORI_LABEL[row.original.kategoriPengirim] ?? row.original.kategoriPengirim}
          </Badge>
        </div>
      ),
    },
    {
      id: "customer",
      accessorFn: (r) => `${r.customer} ${r.kodeCustomer} ${r.wilayah}`,
      header: "Tujuan",
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{row.original.customer}</div>
          <div className="text-xs text-slate-500">
            {row.original.kodeCustomer} · {row.original.wilayah}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "keteranganBarang",
      header: "Barang",
      cell: ({ row }) => (
        <span
          className="block max-w-[220px] truncate text-sm"
          title={row.original.keteranganBarang}
        >
          {row.original.keteranganBarang}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge level={row.original.status === "DIKEMBALIKAN" ? "HIJAU" : "KUNING"}>
          {row.original.status === "DIKEMBALIKAN" ? "Dikembalikan" : "Dibawa"}
        </Badge>
      ),
    },
    {
      id: "aksi",
      header: "Aksi",
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <a
            href={`/api/pdf/sj-eksternal/${row.original.id}`}
            target="_blank"
            rel="noreferrer"
          >
            <Button size="sm" variant="outline" title="Cetak PDF">
              <Printer size={14} /> PDF
            </Button>
          </a>
          {row.original.status === "DIBAWA" && (
            <Button
              size="sm"
              disabled={pending}
              onClick={() => accKembali(row.original)}
            >
              <CheckCircle2 size={14} /> Tandai Kembali (ACC)
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {showCabangFilter && cabangOpts.length > 0 && (
            <div className="w-40">
              <Select
                value={fCabang}
                onChange={(e) => setFCabang(e.target.value)}
                aria-label="Filter cabang"
              >
                <option value="">Semua Cabang</option>
                {cabangOpts.map(([id, nama]) => (
                  <option key={id} value={id}>
                    {nama}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="w-40">
            <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Filter status">
              <option value="">Semua Status</option>
              <option value="DIBAWA">Dibawa</option>
              <option value="DIKEMBALIKAN">Dikembalikan</option>
            </Select>
          </div>
          <div className="w-52">
            <Select value={fKategori} onChange={(e) => setFKategori(e.target.value)} aria-label="Filter kategori">
              <option value="">Semua Kategori</option>
              {Object.entries(KATEGORI_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
          </div>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus size={16} /> Buat SJ Eksternal
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Cari nomor, pengirim, tujuan, barang, atau tgl (24 Nov 2026 / 24/11/2026)..."
        globalFilterFn={(row, _columnId, filterValue) => {
          const raw = String(filterValue ?? "").trim();
          if (!raw) return true;

          const d = row.original;
          const strictDateMatch = matchDateQueryStrict(raw, d.tanggalISO);
          if (strictDateMatch !== null) {
            return strictDateMatch;
          }

          const kategoriLabel = KATEGORI_LABEL[d.kategoriPengirim] ?? d.kategoriPengirim;
          const statusLabel = d.status === "DIKEMBALIKAN" ? "Dikembalikan" : "Dibawa";
          const haystack = [
            d.nomorSj,
            d.cabangNama,
            d.namaPengirim,
            d.kategoriPengirim,
            kategoriLabel,
            d.customer,
            d.kodeCustomer,
            d.wilayah,
            d.keteranganBarang,
            d.status,
            statusLabel,
            d.dibuatOleh,
            buildDateSearchHaystack(d.tanggalISO, d.tanggal),
          ].join(" ");
          return matchTokens(raw, haystack);
        }}
      />

      <SjEksternalForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        customers={customers}
        cabangs={cabangs}
        lockedCabangNama={lockedCabangNama}
      />
    </div>
  );
}
