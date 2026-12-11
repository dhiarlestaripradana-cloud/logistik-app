"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  MapPin,
  Phone,
  User,
  UserPlus,
} from "lucide-react";
import type { PendingCustomerDTO } from "@/modules/customer/queries";

export function VerifikasiCustomerBaruSection({
  items,
  title = "Pengajuan Customer Baru dari Sales",
}: {
  items: PendingCustomerDTO[];
  title?: string;
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Building2 size={16} className="text-indigo-700" />
        <h2 className="text-sm font-bold uppercase tracking-wide text-indigo-900">
          {title} ({items.length})
        </h2>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 md:flex-row md:items-center"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  <UserPlus size={11} /> Customer Baru
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  {item.kodeCustomer}
                </span>
                {item.kunjunganNomor && (
                  <span className="font-mono text-xs font-semibold text-indigo-800">
                    {item.kunjunganNomor}
                  </span>
                )}
                {item.duplikatMirip.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    <AlertTriangle size={11} /> Kemungkinan Duplikat
                  </span>
                )}
              </div>

              <div className="text-base font-bold text-slate-900">
                {item.nama}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} className="text-slate-400" />
                  {item.wilayah}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User size={12} className="text-slate-400" />
                  PIC: <strong className="text-slate-800">{item.pic}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone size={12} className="text-slate-400" />
                  {item.telepon}
                </span>
              </div>

              <div className="text-[11px] text-slate-500">
                Diajukan oleh <strong className="text-slate-700">{item.pengajuNama}</strong> ·{" "}
                {item.createdAtLabel}
                {item.duplikatMirip.length > 0 && (
                  <span className="ml-2 text-amber-700">
                    · Mirip: <strong>{item.duplikatMirip.join(", ")}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="shrink-0">
              <Link
                href={`/kunjungan-sales/verifikasi/customer/${item.id}`}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 md:w-auto"
              >
                Tinjau &amp; Verifikasi <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
