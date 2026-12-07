"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { Calendar, Plus, Pencil, Printer, RotateCcw } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { toggleCustomerAktif } from "../actions";
import type { CustomerDTO } from "../queries";
import { CustomerForm } from "./customer-form";

const rp = (n: number) => "Rp " + n.toLocaleString("id-ID");

const NAMA_BULAN = [
  { val: "01", label: "Januari" },
  { val: "02", label: "Februari" },
  { val: "03", label: "Maret" },
  { val: "04", label: "April" },
  { val: "05", label: "Mei" },
  { val: "06", label: "Juni" },
  { val: "07", label: "Juli" },
  { val: "08", label: "Agustus" },
  { val: "09", label: "September" },
  { val: "10", label: "Oktober" },
  { val: "11", label: "November" },
  { val: "12", label: "Desember" },
] as const;

export function CustomerTable({
  data,
  bulanYM,
  bulanLabel,
  currentYM,
}: {
  data: CustomerDTO[];
  bulanYM: string;
  bulanLabel: string;
  currentYM: string;
}) {
  const router = useRouter();
  const [pendingBulan, startTransition] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDTO | null>(null);

  const [selYear, selMonth] = bulanYM.split("-");
  const currentYear = Number(currentYM.split("-")[0] || 2026);

  const daftarTahun = useMemo(() => {
    const startYear = 2024;
    const endYear = Math.max(currentYear + 1, Number(selYear || currentYear));
    const years: string[] = [];
    for (let y = endYear; y >= startYear; y--) {
      years.push(String(y));
    }
    return years;
  }, [currentYear, selYear]);

  const gantiPeriode = (nextYear: string, nextMonth: string) => {
    const targetYM = `${nextYear}-${nextMonth}`;
    startTransition(() => {
      if (targetYM === currentYM) {
        router.push("/customer");
      } else {
        router.push(`/customer?bulan=${encodeURIComponent(targetYM)}`);
      }
    });
  };

  const totalSjBulanIni = useMemo(
    () => data.reduce((sum, c) => sum + c.totalSjCount, 0),
    [data]
  );

  const columns: ColumnDef<CustomerDTO, unknown>[] = [
    {
      accessorKey: "kodeCustomer",
      header: "Kode",
      cell: ({ row }) => (
        <span className="font-semibold text-slate-900">
          {row.original.kodeCustomer}
        </span>
      ),
    },
    {
      accessorKey: "nama",
      header: "Nama Customer",
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-slate-900">{row.original.nama}</div>
          <div className="max-w-[220px] truncate text-xs text-slate-400">
            {row.original.alamat}
          </div>
        </div>
      ),
    },
    { accessorKey: "wilayah", header: "Wilayah" },
    {
      accessorKey: "sales",
      header: "Sales",
      cell: ({ row }) => row.original.sales ?? "—",
    },
    {
      accessorKey: "defaultUangSatpam",
      header: "Uang Satpam",
      cell: ({ row }) => rp(row.original.defaultUangSatpam),
    },
    {
      accessorKey: "defaultUangGudang",
      header: "Uang Gudang",
      cell: ({ row }) => rp(row.original.defaultUangGudang),
    },
    {
      accessorKey: "totalSjCount",
      header: `Pemakaian SJ (${bulanLabel})`,
      cell: ({ row }) => {
        const c = row.original;
        if (c.totalSjCount === 0) {
          return <span className="text-xs text-slate-400">0x</span>;
        }
        return (
          <div>
            <Badge level="BIRU">{c.totalSjCount}x SJ</Badge>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {c.sjInternalCount} Int · {c.sjEksternalCount} Eks
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "isActive",
      header: "Status",
      cell: ({ row }) =>
        row.original.isActive ? (
          <Badge level="HIJAU">Aktif</Badge>
        ) : (
          <Badge level="ABU">Nonaktif</Badge>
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
              setFormOpen(true);
            }}
          >
            <Pencil size={13} /> Edit
          </Button>
          <form action={toggleCustomerAktif.bind(null, row.original.id)}>
            <ConfirmSubmitButton
              message={
                row.original.isActive
                  ? `Nonaktifkan ${row.original.nama}? Customer tidak akan muncul di pilihan Surat Jalan.`
                  : `Aktifkan kembali ${row.original.nama}?`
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Calendar size={15} className="text-slate-400" />
            <span>Periode Pemakaian SJ:</span>
          </div>
          <div className="w-36">
            <Select
              aria-label="Pilih bulan rekap SJ"
              value={selMonth}
              disabled={pendingBulan}
              onChange={(e) => gantiPeriode(selYear, e.target.value)}
            >
              {NAMA_BULAN.map((b) => (
                <option key={b.val} value={b.val}>
                  {b.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-24">
            <Select
              aria-label="Pilih tahun rekap SJ"
              value={selYear}
              disabled={pendingBulan}
              onChange={(e) => gantiPeriode(e.target.value, selMonth)}
            >
              {daftarTahun.map((th) => (
                <option key={th} value={th}>
                  {th}
                </option>
              ))}
            </Select>
          </div>
          {bulanYM !== currentYM && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pendingBulan}
              onClick={() => {
                const [cy, cm] = currentYM.split("-");
                gantiPeriode(cy, cm);
              }}
              title="Kembali ke bulan berjalan"
            >
              <RotateCcw size={13} /> Bulan Ini
            </Button>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            {pendingBulan
              ? "Memuat periode..."
              : `Total ${bulanLabel}: ${totalSjBulanIni}x SJ terverifikasi`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() =>
              window.open(
                `/api/pdf/laporan-customer?bulan=${encodeURIComponent(bulanYM)}`,
                "_blank"
              )
            }
            className="flex items-center gap-2"
          >
            <Printer size={16} /> Cetak PDF Customer
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> Tambah Customer
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari kode, nama, wilayah, sales..."
      />
      <CustomerForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initial={editing}
      />
    </div>
  );
}
