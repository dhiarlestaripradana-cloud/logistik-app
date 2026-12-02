"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronsUpDown, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatRupiah } from "@/lib/utils/date";

// =====================================================================
//  Combobox Tujuan Terpadu (Popover + tab Customer/Supplier + live search):
//  - Mendukung pemilihan Master Customer (default) maupun Master Supplier
//    bila prop `suppliers` + `onSelectSupplier` diberikan (Surat Jalan Internal).
//  - Kompatibel penuh dengan Surat Jalan Eksternal (`showTarif={false}`,
//    murni Customer tanpa nominal).
// =====================================================================

const MAKS_HASIL = 50;

export type CustomerComboboxItem = {
  id: string;
  kodeCustomer: string;
  nama: string;
  wilayah: string;
  alamat: string;
  defaultUangSatpam?: number;
  defaultUangGudang?: number;
};

export type SupplierComboboxItem = {
  id: string;
  namaPt: string;
  pic: string | null;
  kontak: string | null;
  alamat: string | null;
};

export function CustomerCombobox({
  customers,
  value,
  onSelect,
  suppliers,
  supplierValue = "",
  onSelectSupplier,
  inputId,
  showTarif = true,
  placeholder = "Cari & pilih customer...",
}: {
  customers: CustomerComboboxItem[];
  value: string;
  onSelect: (customerId: string) => void;
  suppliers?: SupplierComboboxItem[];
  supplierValue?: string;
  onSelectSupplier?: (supplierId: string) => void;
  inputId?: string;
  showTarif?: boolean;
  placeholder?: string;
}) {
  const hasSupplierMode = Boolean(suppliers && onSelectSupplier);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"CUSTOMER" | "SUPPLIER">(
    supplierValue ? "SUPPLIER" : "CUSTOMER"
  );
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (supplierValue) setTab("SUPPLIER");
    else if (value) setTab("CUSTOMER");
  }, [value, supplierValue]);

  const terpilihCustomer = useMemo(
    () => (value ? customers.find((c) => c.id === value) ?? null : null),
    [customers, value]
  );

  const terpilihSupplier = useMemo(
    () =>
      hasSupplierMode && supplierValue
        ? (suppliers ?? []).find((s) => s.id === supplierValue) ?? null
        : null,
    [hasSupplierMode, suppliers, supplierValue]
  );

  const hasilCustomer = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cocok = q
      ? customers.filter((c) =>
          `${c.nama} ${c.kodeCustomer} ${c.wilayah} ${c.alamat}`
            .toLowerCase()
            .includes(q)
        )
      : customers;
    return cocok.slice(0, MAKS_HASIL);
  }, [customers, query]);

  const hasilSupplier = useMemo(() => {
    if (!suppliers) return [];
    const q = query.trim().toLowerCase();
    const cocok = q
      ? suppliers.filter((s) =>
          `${s.namaPt} ${s.pic ?? ""} ${s.kontak ?? ""} ${s.alamat ?? ""}`
            .toLowerCase()
            .includes(q)
        )
      : suppliers;
    return cocok.slice(0, MAKS_HASIL);
  }, [suppliers, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTab(supplierValue ? "SUPPLIER" : "CUSTOMER");
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open, supplierValue]);

  const adaPilihan = Boolean(terpilihCustomer || terpilihSupplier);

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        id={inputId}
        suppressHydrationWarning
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3 text-left text-sm outline-none transition focus:border-slate-900 focus:ring-1 focus:ring-slate-900",
          !adaPilihan && "text-slate-400"
        )}
      >
        {terpilihSupplier ? (
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
              SUPPLIER
            </span>
            <span className="min-w-0 truncate font-medium text-slate-900">
              {terpilihSupplier.namaPt}
            </span>
          </span>
        ) : terpilihCustomer ? (
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
              {terpilihCustomer.kodeCustomer}
            </span>
            <span className="min-w-0 truncate font-medium text-slate-900">
              {terpilihCustomer.nama}
              {terpilihCustomer.wilayah && terpilihCustomer.wilayah !== "-"
                ? ` — ${terpilihCustomer.wilayah}`
                : ""}
            </span>
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate">{placeholder}</span>
        )}
        <ChevronsUpDown size={15} className="shrink-0 text-slate-400" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          <div className="absolute left-0 right-0 z-50 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            {hasSupplierMode && (
              <div className="grid grid-cols-2 gap-1 border-b border-slate-100 bg-slate-50/80 p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTab("CUSTOMER");
                    requestAnimationFrame(() => searchRef.current?.focus());
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                    tab === "CUSTOMER"
                      ? "bg-slate-900 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  <Users size={13} className="shrink-0" />
                  <span className="truncate">Customer ({customers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("SUPPLIER");
                    requestAnimationFrame(() => searchRef.current?.focus());
                  }}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                    tab === "SUPPLIER"
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  <Building2 size={13} className="shrink-0" />
                  <span className="truncate">
                    Supplier ({suppliers?.length ?? 0})
                  </span>
                </button>
              </div>
            )}

            <div className="relative border-b border-slate-100">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                ref={searchRef}
                suppressHydrationWarning
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (tab === "SUPPLIER" && hasSupplierMode) {
                      if (hasilSupplier[0]) {
                        onSelectSupplier?.(hasilSupplier[0].id);
                        setOpen(false);
                      }
                    } else if (hasilCustomer[0]) {
                      onSelect(hasilCustomer[0].id);
                      setOpen(false);
                    }
                  }
                }}
                placeholder={
                  tab === "SUPPLIER" && hasSupplierMode
                    ? "Ketik nama PT supplier, PIC, atau alamat..."
                    : "Ketik nama toko, kode, atau wilayah..."
                }
                className="h-10 w-full pl-9 pr-3 text-sm outline-none"
              />
            </div>

            {tab === "SUPPLIER" && hasSupplierMode ? (
              <ul className="max-h-60 overflow-y-auto py-1" role="listbox">
                {hasilSupplier.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-slate-400">
                    <div>
                      Tidak ada supplier yang cocok dengan &ldquo;{query}&rdquo;.
                    </div>
                    {query.trim() && hasilCustomer.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTab("CUSTOMER")}
                        className="mt-1.5 text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Lihat {hasilCustomer.length} hasil di tab Customer &rarr;
                      </button>
                    )}
                  </li>
                ) : (
                  hasilSupplier.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        suppressHydrationWarning
                        onClick={() => {
                          onSelectSupplier?.(s.id);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-emerald-50/60",
                          s.id === supplierValue && "bg-emerald-50/80"
                        )}
                      >
                        <Check
                          size={15}
                          className={cn(
                            "mt-0.5 shrink-0",
                            s.id === supplierValue
                              ? "text-emerald-700"
                              : "text-transparent"
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                              SUPPLIER
                            </span>
                            <span className="truncate font-medium text-slate-900">
                              {s.namaPt}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {[
                              s.pic ? `PIC: ${s.pic}` : null,
                              s.kontak ? s.kontak : null,
                              s.alamat ? s.alamat : "Alamat belum diisi",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            ) : (
              <ul className="max-h-60 overflow-y-auto py-1" role="listbox">
                {hasilCustomer.length === 0 ? (
                  <li className="px-3 py-4 text-center text-sm text-slate-400">
                    <div>
                      Tidak ada customer yang cocok dengan &ldquo;{query}&rdquo;.
                    </div>
                    {hasSupplierMode && query.trim() && hasilSupplier.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTab("SUPPLIER")}
                        className="mt-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Lihat {hasilSupplier.length} hasil di tab Supplier &rarr;
                      </button>
                    )}
                  </li>
                ) : (
                  hasilCustomer.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        suppressHydrationWarning
                        onClick={() => {
                          onSelect(c.id);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50",
                          c.id === value && !supplierValue && "bg-slate-50"
                        )}
                      >
                        <Check
                          size={15}
                          className={cn(
                            "mt-0.5 shrink-0",
                            c.id === value && !supplierValue
                              ? "text-slate-900"
                              : "text-transparent"
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700">
                              {c.kodeCustomer}
                            </span>
                            <span className="truncate font-medium text-slate-900">
                              {c.nama}
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {showTarif
                              ? `${c.wilayah} · satpam ${formatRupiah(c.defaultUangSatpam ?? 0)} · gudang ${formatRupiah(c.defaultUangGudang ?? 0)}`
                              : `${c.wilayah} · ${c.alamat}`}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))
                )}
                {customers.length > MAKS_HASIL &&
                  hasilCustomer.length === MAKS_HASIL && (
                    <li className="px-3 py-2 text-center text-xs text-slate-400">
                      Menampilkan {MAKS_HASIL} teratas — ketik untuk mempersempit.
                    </li>
                  )}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
