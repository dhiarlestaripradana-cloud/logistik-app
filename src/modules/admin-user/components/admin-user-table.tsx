"use client";

import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Printer } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { PERMISSION_CATALOG } from "@/lib/permissions";
import { matchTokens } from "@/lib/utils/search";
import type { CabangOption } from "@/modules/cabang/queries";
import { toggleAdminUserAktif } from "../actions";
import type { AdminUserDTO } from "../queries";
import { AdminUserForm } from "./admin-user-form";

const PERM_LABEL_MAP = new Map(PERMISSION_CATALOG.map((p) => [p.key, p.label]));

export function AdminUserTable({
  data,
  cabangs,
}: {
  data: AdminUserDTO[];
  cabangs: CabangOption[];
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserDTO | null>(null);

  const columns: ColumnDef<AdminUserDTO, unknown>[] = [
    {
      id: "nama",
      accessorFn: (r) => `${r.nama} ${r.username} ${r.namaRole} ${r.nik ?? ""}`,
      header: "Admin & Jabatan",
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-slate-900">{row.original.nama}</div>
          <div className="text-xs text-slate-500">
            @{row.original.username} ·{" "}
            <span className="font-medium text-slate-700">{row.original.namaRole}</span>
          </div>
        </div>
      ),
    },
    {
      id: "cabang",
      accessorFn: (r) => r.cabangNama ?? "Semua Cabang",
      header: "Cabang",
      cell: ({ row }) => (
        <Badge level={row.original.cabangNama ? "BIRU" : "ABU"}>
          {row.original.cabangNama ?? "Semua Cabang"}
        </Badge>
      ),
    },
    {
      id: "identitas",
      accessorFn: (r) => `${r.nik ?? ""} ${r.telepon ?? ""}`,
      header: "NIK & Kontak",
      cell: ({ row }) => (
        <div className="text-xs">
          <div className="font-mono text-slate-700">
            {row.original.nik ? `NIK: ${row.original.nik}` : "NIK: —"}
          </div>
          <div className="text-slate-500">{row.original.telepon || "—"}</div>
        </div>
      ),
    },
    {
      id: "izin",
      accessorFn: (r) =>
        r.allowedMenus.map((k) => PERM_LABEL_MAP.get(k) ?? k).join(" "),
      header: "Tools / Izin Fitur",
      cell: ({ row }) => {
        const menus = row.original.allowedMenus;
        return (
          <div className="flex max-w-xs flex-wrap gap-1">
            {menus.slice(0, 4).map((k) => (
              <span
                key={k}
                className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700"
              >
                {PERM_LABEL_MAP.get(k) ?? k}
              </span>
            ))}
            {menus.length > 4 && (
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700">
                +{menus.length - 4} lainnya
              </span>
            )}
          </div>
        );
      },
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
          <form action={toggleAdminUserAktif.bind(null, row.original.id)}>
            <ConfirmSubmitButton
              message={
                row.original.isActive
                  ? `Nonaktifkan akun ${row.original.nama} (@${row.original.username})? Akses langsung dicabut seketika.`
                  : `Aktifkan kembali akun ${row.original.nama}?`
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          Buat berbagai peran admin (mis. <b>Admin Solo</b>, <b>Admin Surat Penawaran</b>,
          dll.) lengkap dengan biodata, NIK KTP, cakupan cabang, dan centang tools sesuai kebutuhan.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => window.open("/api/pdf/master-admin", "_blank")}
            className="flex items-center gap-2"
          >
            <Printer size={16} /> Cetak PDF Admin
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus size={16} /> Tambah Admin
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Cari nama, username, jabatan, cabang, NIK..."
        globalFilterFn={(row, _col, filterValue) => {
          const raw = String(filterValue ?? "").trim();
          if (!raw) return true;
          const u = row.original;
          const hay = [
            u.nama,
            u.username,
            u.namaRole,
            u.cabangNama ?? "Semua Cabang",
            u.nik ?? "",
            u.telepon ?? "",
            u.isActive ? "Aktif" : "Nonaktif",
          ].join(" ");
          return matchTokens(raw, hay);
        }}
      />

      <AdminUserForm
        open={open}
        onClose={() => setOpen(false)}
        initial={editing}
        cabangs={cabangs}
      />
    </div>
  );
}
