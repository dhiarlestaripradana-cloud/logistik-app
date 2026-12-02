"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Filter,
  RotateCcw,
  Search,
  UserCheck,
  PackageSearch,
  Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { PenawaranFilterOptionsDTO } from "../queries";

export function PenawaranFilterBar({
  options,
  initialCustomer,
  initialBarang,
  initialStartDate,
  initialEndDate,
}: {
  options: PenawaranFilterOptionsDTO;
  initialCustomer: string;
  initialBarang: string;
  initialStartDate: string;
  initialEndDate: string;
}) {
  const router = useRouter();
  const [customer, setCustomer] = useState(initialCustomer);
  const [barang, setBarang] = useState(initialBarang);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);

  // State pencarian lokal di dalam combobox Customer & Barang
  const [cariCustomer, setCariCustomer] = useState("");
  const [bukaCustomer, setBukaCustomer] = useState(false);

  const [cariBarang, setCariBarang] = useState("");
  const [bukaBarang, setBukaBarang] = useState(false);

  const customerTersaring = useMemo(() => {
    const q = cariCustomer.trim().toLowerCase();
    return options.customers.filter((c) => !q || c.toLowerCase().includes(q));
  }, [options.customers, cariCustomer]);

  const barangTersaring = useMemo(() => {
    const q = cariBarang.trim().toLowerCase();
    return options.barangOpsi.filter(
      (b) =>
        !q ||
        b.kode.toLowerCase().includes(q) ||
        b.nama.toLowerCase().includes(q) ||
        b.tipe.toLowerCase().includes(q)
    );
  }, [options.barangOpsi, cariBarang]);

  const barangTerpilihLabel = useMemo(() => {
    if (!barang) return null;
    const found = options.barangOpsi.find((b) => b.value === barang);
    return found ? `${found.kode} — ${found.nama} (${found.tipe})` : barang;
  }, [barang, options.barangOpsi]);

  const terapkanFilter = (next: {
    customer?: string;
    barang?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const c = (next.customer ?? customer).trim();
    const b = (next.barang ?? barang).trim();
    const s = (next.startDate ?? startDate).trim();
    const e = (next.endDate ?? endDate).trim();

    const sp = new URLSearchParams();
    if (c) sp.set("customer", c);
    if (b) sp.set("barang", b);
    if (s) sp.set("startDate", s);
    if (e) sp.set("endDate", e);
    const qs = sp.toString();
    router.push(qs ? `/penawaran?${qs}` : "/penawaran");
  };

  const resetFilter = () => {
    setCustomer("");
    setBarang("");
    setStartDate("");
    setEndDate("");
    setCariCustomer("");
    setCariBarang("");
    setBukaCustomer(false);
    setBukaBarang(false);
    router.push("/penawaran");
  };

  const adaFilterAktif = Boolean(
    customer.trim() || barang.trim() || startDate.trim() || endDate.trim()
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Filter size={14} />
          <span>Filter</span>
        </div>
        {adaFilterAktif && (
          <button
            type="button"
            onClick={resetFilter}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            <RotateCcw size={13} />
            Reset Semua Filter
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
        {/* 1. Combobox Filter Customer */}
        <div className="relative min-w-0 md:col-span-4">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Filter Customer
          </label>
          <button
            type="button"
            onClick={() => {
              setBukaCustomer((v) => !v);
              setBukaBarang(false);
            }}
            className="flex w-full min-w-0 items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-xs transition hover:border-slate-400"
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <UserCheck size={15} className="shrink-0 text-slate-400" />
              {customer ? (
                <span className="truncate font-semibold text-slate-900">{customer}</span>
              ) : (
                <span className="truncate text-slate-400">Semua Customer...</span>
              )}
            </span>
            <Search size={14} className="ml-2 shrink-0 text-slate-400" />
          </button>

          {bukaCustomer && (
            <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <input
                type="text"
                value={cariCustomer}
                onChange={(e) => setCariCustomer(e.target.value)}
                placeholder="Ketik nama customer..."
                className="mb-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                autoFocus
              />
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setCustomer("");
                    setBukaCustomer(false);
                    terapkanFilter({ customer: "" });
                  }}
                  className={cn(
                    "w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50",
                    !customer && "bg-blue-50/70 font-semibold text-blue-800"
                  )}
                >
                  Semua Customer
                </button>
                {customerTersaring.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setCustomer(c);
                      setBukaCustomer(false);
                      terapkanFilter({ customer: c });
                    }}
                    className={cn(
                      "w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-800 hover:bg-slate-50",
                      customer === c && "bg-blue-50/70 font-semibold text-blue-800"
                    )}
                  >
                    {c}
                  </button>
                ))}
                {cariCustomer.trim() !== "" &&
                  !customerTersaring.includes(cariCustomer.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        const q = cariCustomer.trim();
                        setCustomer(q);
                        setBukaCustomer(false);
                        terapkanFilter({ customer: q });
                      }}
                      className="w-full rounded-lg px-2.5 py-2 text-left text-xs text-blue-600 hover:bg-blue-50"
                    >
                      Cari kata kunci: &ldquo;{cariCustomer.trim()}&rdquo;
                    </button>
                  )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Combobox Filter Barang (Produk Racikan / Bahan Murni) */}
        <div className="relative min-w-0 md:col-span-4">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Filter Barang
          </label>
          <button
            type="button"
            onClick={() => {
              setBukaBarang((v) => !v);
              setBukaCustomer(false);
            }}
            className="flex w-full min-w-0 items-center justify-between rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-xs transition hover:border-slate-400"
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <PackageSearch size={15} className="shrink-0 text-slate-400" />
              {barangTerpilihLabel ? (
                <span className="truncate font-semibold text-slate-900">
                  {barangTerpilihLabel}
                </span>
              ) : (
                <span className="truncate text-slate-400">
                  Semua Barang (Produk &amp; Bahan Murni)...
                </span>
              )}
            </span>
            <Search size={14} className="ml-2 shrink-0 text-slate-400" />
          </button>

          {bukaBarang && (
            <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <input
                type="text"
                value={cariBarang}
                onChange={(e) => setCariBarang(e.target.value)}
                placeholder="Ketik kode atau nama barang..."
                className="mb-2 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                autoFocus
              />
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setBarang("");
                    setBukaBarang(false);
                    terapkanFilter({ barang: "" });
                  }}
                  className={cn(
                    "w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50",
                    !barang && "bg-blue-50/70 font-semibold text-blue-800"
                  )}
                >
                  Semua Barang
                </button>
                {barangTersaring.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => {
                      setBarang(b.value);
                      setBukaBarang(false);
                      terapkanFilter({ barang: b.value });
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50",
                      barang === b.value && "bg-blue-50/70"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {b.kode}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {b.nama}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        b.tipe === "Produk Racikan"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {b.tipe}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Filter Tanggal Mulai (Start Date) */}
        <div className="md:col-span-2">
          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
            <Calendar size={12} className="text-slate-400" />
            Dari Tanggal
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              const v = e.target.value;
              setStartDate(v);
              terapkanFilter({ startDate: v });
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* 4. Filter Tanggal Akhir (End Date) */}
        <div className="md:col-span-2">
          <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700">
            <Calendar size={12} className="text-slate-400" />
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              const v = e.target.value;
              setEndDate(v);
              terapkanFilter({ endDate: v });
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
