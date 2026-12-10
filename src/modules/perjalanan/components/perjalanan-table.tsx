"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, FileText, Pencil, Plus, Printer } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge, type BadgeLevel } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { formatRupiah } from "@/lib/utils/date";
import {
  buildDateSearchHaystack,
  matchDateQueryStrict,
  matchTokens,
} from "@/lib/utils/search";
import { batalkanSuratJalan, terbitkanSuratJalan } from "../actions";
import type { PerjalananListDTO } from "../queries";

export const STATUS_TRIP_BADGE: Record<string, { level: BadgeLevel; label: string }> = {
  DRAFT: { level: "ABU", label: "Draft" },
  DITUGASKAN: { level: "BIRU", label: "Ditugaskan" },
  BERJALAN: { level: "KUNING", label: "Berjalan" },
  MENUNGGU_VERIFIKASI: { level: "KUNING", label: "Menunggu Verifikasi" },
  SELESAI: { level: "HIJAU", label: "Selesai" },
  DIBATALKAN: { level: "MERAH", label: "Dibatalkan" },
};

// Tombol aksi server-action dengan konfirmasi + tampilan error (alert).
function AksiTrip({
  label,
  confirmMsg,
  variant,
  onRun,
}: {
  label: string;
  confirmMsg: string;
  variant: "outline" | "destructive";
  onRun: () => Promise<{ error?: string; success?: boolean } | null>;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={pending}
      onClick={() => {
        if (!window.confirm(confirmMsg)) return;
        startTransition(async () => {
          const res = await onRun();
          if (res?.error) window.alert(res.error);
        });
      }}
    >
      {pending ? "..." : label}
    </Button>
  );
}

export function PerjalananTable({
  data,
  showCabangFilter = false,
}: {
  data: PerjalananListDTO[];
  showCabangFilter?: boolean;
}) {
  const [fCabang, setFCabang] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fKendaraan, setFKendaraan] = useState("");
  const [fDriver, setFDriver] = useState("");

  const cabangOpts = useMemo(
    () => [
      ...new Map(
        data
          .filter((d) => d.cabangId)
          .map((d) => [d.cabangId!, d.cabangNama])
      ).entries(),
    ],
    [data]
  );
  const armadaOpts = useMemo(
    () => [...new Map(data.map((d) => [d.kendaraanId, d.kendaraan])).entries()],
    [data]
  );
  const driverOpts = useMemo(
    () => [...new Map(data.map((d) => [d.driverId, d.driver])).entries()],
    [data]
  );

  const filtered = useMemo(
    () =>
      data.filter(
        (d) =>
          (!fCabang || d.cabangId === fCabang) &&
          (!fStatus || d.status === fStatus) &&
          (!fKendaraan || d.kendaraanId === fKendaraan) &&
          (!fDriver || d.driverId === fDriver)
      ),
    [data, fCabang, fStatus, fKendaraan, fDriver]
  );

  const columns: ColumnDef<PerjalananListDTO, unknown>[] = [
    {
      id: "nomorSj",
      accessorFn: (r) =>
        `${r.nomorSj} ${r.cabangNama} ${r.tanggalBerangkat} ${r.tanggalBerangkatISO}`,
      header: "No. Surat Jalan",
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
          <div className="text-xs text-slate-500">{row.original.tanggalBerangkat}</div>
        </div>
      ),
    },
    { accessorKey: "kendaraan", header: "Armada" },
    { accessorKey: "driver", header: "Driver" },
    {
      id: "drop",
      accessorFn: (r) => r.labelDrop,
      header: "Drop",
      cell: ({ row }) => (
        <div className="min-w-[200px] max-w-md whitespace-normal break-words text-slate-700">
          <span className="font-medium text-slate-900">
            {row.original.jumlahTujuan} titik
          </span>
          {row.original.daftarNamaTujuan.length > 0 && (
            <span>: {row.original.daftarNamaTujuan.join(", ")}</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "uangJalan",
      header: "Uang Jalan",
      cell: ({ row }) => (
        <div>
          <div className="font-medium">{formatRupiah(row.original.uangJalan)}</div>
          <div className="mt-0.5">
            {row.original.metodeUangJalan === "REKENING" ? (
              <Badge level="BIRU">Transfer</Badge>
            ) : (
              <Badge level="HIJAU">Tunai</Badge>
            )}
          </div>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const s = STATUS_TRIP_BADGE[row.original.status] ?? {
          level: "ABU" as const,
          label: row.original.status,
        };
        return <Badge level={s.level}>{s.label}</Badge>;
      },
    },
    {
      id: "aksi",
      header: "Aksi",
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/perjalanan/${t.id}`}>
              <Button size="sm" variant="ghost" title="Lihat detail">
                <Eye size={14} /> Detail
              </Button>
            </Link>
            <a href={`/api/pdf/surat-jalan/${t.id}`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline" title="Cetak PDF Surat Jalan">
                <Printer size={14} /> PDF
              </Button>
            </a>
            
            {/* 👇 INI YANG DIUBAH: Tombol Edit dipisah biar muncul di DITUGASKAN juga */}
            {(t.status === "DRAFT" || t.status === "DITUGASKAN") && (
              <Link href={`/perjalanan/${t.id}/edit`}>
                <Button size="sm" variant="outline" title="Edit">
                  <Pencil size={14} /> Edit
                </Button>
              </Link>
            )}

            {/* Tombol Terbitkan tetap HANYA untuk DRAFT */}
            {t.status === "DRAFT" && (
              <AksiTrip
                label="Terbitkan"
                variant="outline"
                confirmMsg={`Terbitkan ${t.nomorSj} dan tugaskan driver ${t.driver}? Armada akan terkunci DALAM PERJALANAN.`}
                onRun={() => terbitkanSuratJalan(t.id)}
              />
            )}

            {(t.status === "DRAFT" || t.status === "DITUGASKAN") && (
              <AksiTrip
                label="Batalkan"
                variant="destructive"
                confirmMsg={`Batalkan ${t.nomorSj}? Trip batal TIDAK menyentuh Buku Kas (2-Step Settlement).`}
                onRun={() => batalkanSuratJalan(t.id)}
              />
            )}
          </div>
        );
      },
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
          <div className="w-44">
            <Select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Filter status">
              <option value="">Semua Status</option>
              {Object.entries(STATUS_TRIP_BADGE).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Select value={fKendaraan} onChange={(e) => setFKendaraan(e.target.value)} aria-label="Filter armada">
              <option value="">Semua Armada</option>
              {armadaOpts.map(([id, plat]) => (
                <option key={id} value={id}>{plat}</option>
              ))}
            </Select>
          </div>
          <div className="w-44">
            <Select value={fDriver} onChange={(e) => setFDriver(e.target.value)} aria-label="Filter driver">
              <option value="">Semua Driver</option>
              {driverOpts.map(([id, nama]) => (
                <option key={id} value={id}>{nama}</option>
              ))}
            </Select>
          </div>
        </div>
        
        {/* 👇 INI DIA TOMBOL BARUNYA UDAH DITAMBAHIN DER */}
        <div className="flex gap-2">
          <a
            href={fCabang ? `/api/pdf/manifest?cabangId=${fCabang}` : "/api/pdf/manifest"}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="outline" className="border-slate-300 text-slate-700 hover:bg-slate-50">
              <Printer size={16} className="mr-2" /> Cetak Manifest Diterbitkan
            </Button>
          </a>
          <Link href="/perjalanan/buat">
            <Button>
              <Plus size={16} className="mr-2" /> Buat Surat Jalan
            </Button>
          </Link>
        </div>

      </div>

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Cari No. SJ, tujuan, armada, driver, atau tgl (20 Nov 2026 / 20/11/2026)..."
        globalFilterFn={(row, _columnId, filterValue) => {
          const raw = String(filterValue ?? "").trim();
          if (!raw) return true;

          const d = row.original;
          const strictDateMatch = matchDateQueryStrict(raw, d.tanggalBerangkatISO);
          if (strictDateMatch !== null) {
            return strictDateMatch;
          }

          const statusLabel = STATUS_TRIP_BADGE[d.status]?.label ?? d.status;
          const haystack = [
            d.nomorSj,
            d.cabangNama,
            d.labelDrop,
            d.daftarNamaTujuan.join(" "),
            d.kendaraan,
            d.driver,
            d.status,
            statusLabel,
            buildDateSearchHaystack(d.tanggalBerangkatISO, d.tanggalBerangkat),
          ].join(" ");
          return matchTokens(raw, haystack);
        }}
      />

      <p className="flex items-center gap-1.5 text-xs text-slate-400">
        <FileText size={13} />
        Trip berstatus BERJALAN tidak dapat dibatalkan — selesaikan lewat laporan driver (kebijakan Blueprint 3).
      </p>
    </div>
  );
}