"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  FlaskConical,
  Package,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Calculator,
  Save,
  Search,
  Box,
  Building2,
  Truck,
  Send,
} from "lucide-react";
import type { SalesOptionDTO } from "@/modules/sales-user/queries";
import { formatRupiah, toMoney } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";
import {
  SuratPenawaranSchema,
  hitungHargaJualItem,
  type SuratPenawaranInput,
} from "../schema";
import { createPenawaran, updatePenawaran } from "../actions";
import type {
  BahanMurniOpsiDTO,
  CustomerPenawaranOpsiDTO,
  ProdukMixingOpsiDTO,
  SupplierPenawaranOpsiDTO,
  SuratPenawaranListDTO,
} from "../queries";

type ModeItem = "PRODUK" | "BAHAN";
type SumberPerusahaan = "CUSTOMER" | "SUPPLIER";

// ---------------------------------------------------------------------
//  Sub-komponen Combobox Pencarian Perusahaan (Master Customer / Supplier)
// ---------------------------------------------------------------------
function PerusahaanSearchSelect({
  sumber,
  value,
  onSelectCustomer,
  onSelectSupplier,
  customerList,
  supplierList,
  error,
}: {
  sumber: SumberPerusahaan;
  value: string;
  onSelectCustomer: (c: CustomerPenawaranOpsiDTO) => void;
  onSelectSupplier: (s: SupplierPenawaranOpsiDTO) => void;
  customerList: CustomerPenawaranOpsiDTO[];
  supplierList: SupplierPenawaranOpsiDTO[];
  error?: string;
}) {
  const [cari, setCari] = useState("");
  const [terbuka, setTerbuka] = useState(false);

  const opsiCustomer = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return customerList.filter(
      (c) =>
        !q ||
        c.nama.toLowerCase().includes(q) ||
        c.kodeCustomer.toLowerCase().includes(q) ||
        c.wilayah.toLowerCase().includes(q) ||
        (c.pic ?? "").toLowerCase().includes(q) ||
        (c.sales ?? "").toLowerCase().includes(q)
    );
  }, [cari, customerList]);

  const opsiSupplier = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return supplierList.filter(
      (s) =>
        !q ||
        s.namaPt.toLowerCase().includes(q) ||
        (s.pic ?? "").toLowerCase().includes(q) ||
        (s.kontak ?? "").toLowerCase().includes(q)
    );
  }, [cari, supplierList]);

  const terpilihCustomer = useMemo(() => {
    if (!value || sumber !== "CUSTOMER") return null;
    return (
      customerList.find(
        (c) => c.nama.toLowerCase() === value.trim().toLowerCase()
      ) ?? null
    );
  }, [value, sumber, customerList]);

  const terpilihSupplier = useMemo(() => {
    if (!value || sumber !== "SUPPLIER") return null;
    return (
      supplierList.find(
        (s) => s.namaPt.toLowerCase() === value.trim().toLowerCase()
      ) ?? null
    );
  }, [value, sumber, supplierList]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm transition focus:outline-none focus:ring-2",
          error
            ? "border-red-300 focus:ring-red-500/20"
            : "border-slate-300 hover:border-slate-400 focus:border-slate-900 focus:ring-slate-900/10"
        )}
      >
        {sumber === "CUSTOMER" && terpilihCustomer ? (
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-700">
                {terpilihCustomer.kodeCustomer}
              </span>
              <span className="truncate font-semibold text-slate-900">
                {terpilihCustomer.nama}
              </span>
            </div>
            <div className="mt-0.5 truncate text-xs text-slate-500">
              {terpilihCustomer.wilayah} · PIC:{" "}
              <span className="font-medium text-slate-700">
                {terpilihCustomer.pic || "-"}
              </span>{" "}
              · Sales:{" "}
              <span className="font-medium text-slate-700">
                {terpilihCustomer.sales || "-"}
              </span>
            </div>
          </div>
        ) : sumber === "SUPPLIER" && terpilihSupplier ? (
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-emerald-700">
                SUPPLIER
              </span>
              <span className="truncate font-semibold text-slate-900">
                {terpilihSupplier.namaPt}
              </span>
            </div>
            <div className="mt-0.5 truncate text-xs text-slate-500">
              PIC:{" "}
              <span className="font-medium text-slate-700">
                {terpilihSupplier.pic || "-"}
              </span>
              {terpilihSupplier.kontak
                ? ` · Kontak: ${terpilihSupplier.kontak}`
                : ""}
            </div>
          </div>
        ) : value ? (
          <div className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-slate-900">
              {value}
            </span>
          </div>
        ) : (
          <span className="text-slate-400">
            {sumber === "CUSTOMER"
              ? "Pilih atau cari dari Master Customer..."
              : "Pilih atau cari dari Master Supplier..."}
          </span>
        )}
        <Search size={16} className="ml-2 shrink-0 text-slate-400" />
      </button>

      {terbuka && (
        <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="relative mb-2">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={
                sumber === "CUSTOMER"
                  ? "Cari kode, nama PT, wilayah, PIC, atau Sales..."
                  : "Cari nama PT supplier, PIC, atau kontak..."
              }
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
            {sumber === "CUSTOMER" ? (
              opsiCustomer.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Tidak ada Master Customer yang cocok.
                </div>
              ) : (
                opsiCustomer.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(c);
                      setTerbuka(false);
                      setCari("");
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-slate-50",
                      value.toLowerCase() === c.nama.toLowerCase() &&
                        "bg-blue-50/70"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-blue-700">
                          {c.kodeCustomer}
                        </span>
                        <span className="truncate font-semibold text-slate-900">
                          {c.nama}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {c.wilayah} · PIC: {c.pic || "-"} · Sales:{" "}
                        {c.sales || "-"}
                      </div>
                    </div>
                  </button>
                ))
              )
            ) : opsiSupplier.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Tidak ada Master Supplier yang cocok.
              </div>
            ) : (
              opsiSupplier.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectSupplier(s);
                    setTerbuka(false);
                    setCari("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-slate-50",
                    value.toLowerCase() === s.namaPt.toLowerCase() &&
                      "bg-emerald-50/70"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                        SUPPLIER
                      </span>
                      <span className="truncate font-semibold text-slate-900">
                        {s.namaPt}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      PIC: {s.pic || "-"}
                      {s.kontak ? ` · Kontak: ${s.kontak}` : ""}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="mt-2 flex justify-end border-t border-slate-100 pt-1.5">
            <button
              type="button"
              onClick={() => setTerbuka(false)}
              className="rounded px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------
//  Sub-komponen Combobox Pencarian Barang (Produk Racikan / Bahan Murni)
// ---------------------------------------------------------------------
function KatalogSearchSelect({
  mode,
  value,
  onChange,
  produkList,
  bahanList,
  preferredSupplierName,
  isLockedPricing = false,
  error,
}: {
  mode: ModeItem | "ALL";
  value: string;
  onChange: (id: string) => void;
  produkList: ProdukMixingOpsiDTO[];
  bahanList: BahanMurniOpsiDTO[];
  preferredSupplierName?: string;
  isLockedPricing?: boolean;
  error?: string;
}) {
  const [cari, setCari] = useState("");
  const [terbuka, setTerbuka] = useState(false);

  const opsi = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const pref = (preferredSupplierName ?? "").trim().toLowerCase();
    if (mode === "ALL") {
      const semua = [
        ...produkList.map((p) => ({
          id: `PRODUK:${p.id}`,
          kode: p.kodeProduk,
          nama: p.namaProduk,
          satuan: p.satuanTarget,
          hpp: p.hppPerSatuan,
          sublabel: `Satuan: ${p.satuanTarget}`,
          isPreferredSupplier: false,
        })),
        ...bahanList.map((b) => ({
          id: `BAHAN:${b.id}`,
          kode: b.kodeBahan,
          nama: b.nama,
          satuan: b.satuan,
          hpp: b.hppPerSatuan,
          sublabel: `Satuan: ${b.satuan}`,
          isPreferredSupplier: false,
        })),
      ];
      return semua
        .filter(
          (x) =>
            !q ||
            x.kode.toLowerCase().includes(q) ||
            x.nama.toLowerCase().includes(q)
        )
        .sort((a, b) => a.nama.localeCompare(b.nama));
    }
    if (mode === "PRODUK") {
      return produkList
        .filter(
          (p) =>
            !q ||
            p.kodeProduk.toLowerCase().includes(q) ||
            p.namaProduk.toLowerCase().includes(q)
        )
        .map((p) => ({
          id: p.id,
          kode: p.kodeProduk,
          nama: p.namaProduk,
          satuan: p.satuanTarget,
          hpp: p.hppPerSatuan,
          sublabel: isLockedPricing
            ? `Satuan: ${p.satuanTarget}`
            : `Target ${p.targetVolume} ${p.satuanTarget} · ${p.jumlahKomponen} bahan`,
          isPreferredSupplier: false,
        }));
    }
    return bahanList
      .filter(
        (b) =>
          !q ||
          b.kodeBahan.toLowerCase().includes(q) ||
          b.nama.toLowerCase().includes(q) ||
          (b.namaSupplier ?? "").toLowerCase().includes(q)
      )
      .map((b) => {
        const isPreferredSupplier =
          Boolean(pref) &&
          (b.namaSupplier ?? "").trim().toLowerCase() === pref;
        return {
          id: b.id,
          kode: b.kodeBahan,
          nama: b.nama,
          satuan: b.satuan,
          hpp: b.hppPerSatuan,
          sublabel: b.namaSupplier
            ? `${b.namaSupplier} · per ${b.satuan}`
            : isLockedPricing
              ? `Satuan: ${b.satuan}`
              : `Bahan Murni · per ${b.satuan}`,
          isPreferredSupplier,
        };
      })
      .sort((a, b) => {
        if (a.isPreferredSupplier !== b.isPreferredSupplier) {
          return a.isPreferredSupplier ? -1 : 1;
        }
        return a.nama.localeCompare(b.nama);
      });
  }, [mode, cari, produkList, bahanList, preferredSupplierName, isLockedPricing]);

  const terpilih = useMemo(() => {
    if (!value) return null;
    if (mode === "ALL") {
      if (value.startsWith("PRODUK:")) {
        const rawId = value.slice("PRODUK:".length);
        const p = produkList.find((x) => x.id === rawId);
        return p
          ? {
              kode: p.kodeProduk,
              nama: p.namaProduk,
              satuan: p.satuanTarget,
              hpp: p.hppPerSatuan,
            }
          : null;
      }
      if (value.startsWith("BAHAN:")) {
        const rawId = value.slice("BAHAN:".length);
        const b = bahanList.find((x) => x.id === rawId);
        return b
          ? {
              kode: b.kodeBahan,
              nama: b.nama,
              satuan: b.satuan,
              hpp: b.hppPerSatuan,
            }
          : null;
      }
      return null;
    }
    if (mode === "PRODUK") {
      const p = produkList.find((x) => x.id === value);
      return p
        ? {
            kode: p.kodeProduk,
            nama: p.namaProduk,
            satuan: p.satuanTarget,
            hpp: p.hppPerSatuan,
          }
        : null;
    }
    const b = bahanList.find((x) => x.id === value);
    return b
      ? {
          kode: b.kodeBahan,
          nama: b.nama,
          satuan: b.satuan,
          hpp: b.hppPerSatuan,
        }
      : null;
  }, [mode, value, produkList, bahanList]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setTerbuka((v) => !v)}
        className={cn(
          "flex w-full items-center justify-between rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm transition focus:outline-none focus:ring-2",
          error
            ? "border-red-300 focus:ring-red-500/20"
            : "border-slate-300 hover:border-slate-400 focus:border-slate-900 focus:ring-slate-900/10"
        )}
      >
        {terpilih ? (
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {terpilih.kode}
              </span>
              <span className="truncate font-medium text-slate-900">
                {terpilih.nama}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {isLockedPricing ? "Harga Katalog:" : "Harga Patokan / HPP:"}{" "}
              <span className="font-semibold text-slate-700">
                {formatRupiah(terpilih.hpp)}
              </span>{" "}
              / {terpilih.satuan}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">
            {mode === "ALL"
              ? "Pilih atau cari barang..."
              : mode === "PRODUK"
                ? "Pilih atau cari Produk Racikan..."
                : "Pilih atau cari Bahan Murni..."}
          </span>
        )}
        <Search size={16} className="ml-2 shrink-0 text-slate-400" />
      </button>

      {terbuka && (
        <div className="absolute left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          <div className="relative mb-2">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder={
                mode === "ALL"
                  ? "Ketik kode atau nama barang..."
                  : mode === "PRODUK"
                    ? "Ketik kode atau nama produk racikan..."
                    : isLockedPricing
                      ? "Ketik kode atau nama bahan murni..."
                      : "Ketik kode, nama bahan murni, atau nama supplier..."
              }
              className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-3 text-xs focus:border-slate-900 focus:outline-none"
              autoFocus
            />
          </div>

          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
            {opsi.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {mode === "ALL"
                  ? "Tidak ada barang yang cocok."
                  : mode === "PRODUK"
                    ? "Tidak ada produk racikan yang cocok."
                    : "Tidak ada bahan murni yang cocok."}
              </div>
            ) : (
              opsi.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onChange(item.id);
                    setTerbuka(false);
                    setCari("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-slate-50",
                    value === item.id && "bg-blue-50/70"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {item.kode}
                      </span>
                      <span className="truncate font-semibold text-slate-900">
                        {item.nama}
                      </span>
                      {item.isPreferredSupplier && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Barang Supplier Ini
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {item.sublabel}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono font-semibold text-slate-800">
                      {formatRupiah(item.hpp)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      per {item.satuan}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="mt-2 flex justify-end border-t border-slate-100 pt-1.5">
            <button
              type="button"
              onClick={() => setTerbuka(false)}
              className="rounded px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------
//  KOMPONEN UTAMA: FORM BUAT / EDIT PENAWARAN (Multi-Kemasan + CRN + Nego Supplier)
// ---------------------------------------------------------------------
type CabangHargaOpsi = {
  id: string;
  kode: string;
  nama: string;
  tambahanOngkirPerSatuan?: number;
};

type PrefillPenawaran = {
  namaCustomer?: string;
  picCustomer?: string;
  namaSales?: string;
  cabangHargaId?: string;
  produkId?: string;
  bahanMurniId?: string;
};

export function FormPenawaranBaru({
  produkList,
  bahanList,
  customerList = [],
  supplierList = [],
  cabangs = [],
  salesOptions = [],
  hargaKatalogByCabang,
  defaultTanggal,
  initialData,
  prefill,
  isLockedPricing = false,
  defaultMarkupPersen = 20,
  lockedPpnPersen = 11,
}: {
  produkList: ProdukMixingOpsiDTO[];
  bahanList: BahanMurniOpsiDTO[];
  customerList?: CustomerPenawaranOpsiDTO[];
  supplierList?: SupplierPenawaranOpsiDTO[];
  cabangs?: CabangHargaOpsi[];
  salesOptions?: SalesOptionDTO[];
  hargaKatalogByCabang?: Record<string, Record<string, number>>;
  defaultTanggal: string;
  initialData?: SuratPenawaranListDTO;
  prefill?: PrefillPenawaran;
  isLockedPricing?: boolean;
  defaultMarkupPersen?: number;
  lockedPpnPersen?: number;
}) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [suksesInfo, setSuksesInfo] = useState<{
    id: string;
    nomorSurat: string;
    nomorKunjungan?: string;
  } | null>(null);

  // State opsional: Langsung lempar & jadwalkan SPH ke HP Sales
  const [lemparSalesAktif, setLemparSalesAktif] = useState(false);
  const [lemparSalesId, setLemparSalesId] = useState(
    () => salesOptions[0]?.id ?? ""
  );
  const [lemparTanggal, setLemparTanggal] = useState(defaultTanggal);
  const [lemparCatatan, setLemparCatatan] = useState("");

  const defaultCabangHargaId =
    initialData?.cabangHargaId ?? prefill?.cabangHargaId ?? cabangs[0]?.id ?? "";

  const initialSumber: SumberPerusahaan = useMemo(() => {
    if (isLockedPricing) return "CUSTOMER";
    if (initialData) {
      const matchSupplier = supplierList.some(
        (s) => s.namaPt.toLowerCase() === initialData.namaCustomer.toLowerCase()
      );
      const matchCustomer = customerList.some(
        (c) => c.nama.toLowerCase() === initialData.namaCustomer.toLowerCase()
      );
      if (matchSupplier && (!initialData.namaSales || !matchCustomer)) {
        return "SUPPLIER";
      }
    }
    return "CUSTOMER";
  }, [isLockedPricing, initialData, supplierList, customerList]);

  const [sumberPerusahaan, setSumberPerusahaan] =
    useState<SumberPerusahaan>(initialSumber);

  const [modes, setModes] = useState<ModeItem[]>(() => {
    if (initialData && initialData.items.length > 0) {
      return initialData.items.map((it) =>
        it.produkId ? "PRODUK" : "BAHAN"
      );
    }
    if (prefill?.bahanMurniId) return ["BAHAN"];
    if (prefill?.produkId) return ["PRODUK"];
    return [
      initialSumber === "SUPPLIER"
        ? "BAHAN"
        : produkList.length > 0
          ? "PRODUK"
          : "BAHAN",
    ];
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<SuratPenawaranInput>({
    resolver: zodResolver(SuratPenawaranSchema),
    defaultValues: initialData
      ? {
          id: initialData.id,
          cabangHargaId: defaultCabangHargaId,
          sumberPerusahaan: initialSumber,
          namaCustomer: initialData.namaCustomer,
          namaSales: initialData.namaSales ?? "",
          picCustomer: initialData.picCustomer ?? "",
          tanggal: initialData.tanggalISO,
          pajakPersen: initialData.pajakPersen,
          status: initialData.status === "DEAL" ? "DEAL" : "DRAFT",
          catatan: initialData.catatan ?? "",
          items: initialData.items.map((it) => ({
            produkId: it.produkId ?? "",
            bahanMurniId: it.bahanMurniId ?? "",
            namaAlias: it.namaAlias ?? "",
            qty: it.qty,
            markupPersen: it.markupPersen,
            hargaNegoSatuan: it.hargaSatuanAkhir,
            crnPerUnit: it.crnPerUnit,
            kemasanDariKita: it.kemasanDariKita,
            namaKemasan: it.namaKemasan ?? "",
            biayaKemasan: it.biayaKemasanSatuan,
            qtyKemasan: it.qtyKemasan || 1,
          })),
        }
      : {
          cabangHargaId: defaultCabangHargaId,
          sumberPerusahaan: "CUSTOMER",
          namaCustomer: prefill?.namaCustomer ?? "",
          namaSales: prefill?.namaSales ?? "",
          picCustomer: prefill?.picCustomer ?? "",
          tanggal: defaultTanggal,
          pajakPersen: 0,
          status: "DRAFT",
          catatan: "",
          items: [
            {
              produkId: prefill?.produkId ?? "",
              bahanMurniId: prefill?.bahanMurniId ?? "",
              namaAlias: "",
              qty: 1,
              markupPersen: isLockedPricing ? 0 : defaultMarkupPersen,
              hargaNegoSatuan: 0,
              crnPerUnit: 0,
              kemasanDariKita: false,
              namaKemasan: "",
              biayaKemasan: 0,
              qtyKemasan: 1,
            },
          ],
        },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items",
  });

  const watchedItems = useWatch({ control, name: "items" }) ?? [];
  const watchedPajakPersen = useWatch({ control, name: "pajakPersen" }) ?? 0;
  const watchedStatus = useWatch({ control, name: "status" }) ?? "DRAFT";
  const watchedNamaCustomer =
    useWatch({ control, name: "namaCustomer" }) ?? "";
  const watchedCabangHargaId =
    useWatch({ control, name: "cabangHargaId" }) ?? defaultCabangHargaId;

  const ongkirCabangAktif = useMemo(() => {
    if (isLockedPricing || sumberPerusahaan === "SUPPLIER") return 0;
    const c = cabangs.find((x) => x.id === watchedCabangHargaId) ?? cabangs[0];
    return toMoney(Math.max(0, Number(c?.tambahanOngkirPerSatuan ?? 0)));
  }, [isLockedPricing, sumberPerusahaan, cabangs, watchedCabangHargaId]);

  const effectiveProdukList = useMemo(() => {
    if (!isLockedPricing || !hargaKatalogByCabang) return produkList;
    const priceMap = hargaKatalogByCabang[watchedCabangHargaId];
    if (!priceMap) return produkList;
    return produkList.map((p) => ({
      ...p,
      hppPerSatuan: priceMap[`PRODUK:${p.id}`] ?? p.hppPerSatuan,
    }));
  }, [isLockedPricing, hargaKatalogByCabang, watchedCabangHargaId, produkList]);

  const effectiveBahanList = useMemo(() => {
    if (!isLockedPricing || !hargaKatalogByCabang) return bahanList;
    const priceMap = hargaKatalogByCabang[watchedCabangHargaId];
    if (!priceMap) return bahanList;
    return bahanList.map((b) => ({
      ...b,
      hppPerSatuan: priceMap[`BAHAN:${b.id}`] ?? b.hppPerSatuan,
    }));
  }, [isLockedPricing, hargaKatalogByCabang, watchedCabangHargaId, bahanList]);

  const gantiSumberPerusahaan = (sumberBaru: SumberPerusahaan) => {
    if (sumberBaru === sumberPerusahaan) return;
    setSumberPerusahaan(sumberBaru);
    setValue("sumberPerusahaan", sumberBaru, { shouldValidate: false });
    setValue("namaCustomer", "", { shouldValidate: false });
    setValue("picCustomer", "", { shouldValidate: false });
    setValue("namaSales", "", { shouldValidate: false });
    clearErrors(["namaCustomer", "picCustomer", "namaSales"]);

    if (sumberBaru === "SUPPLIER") {
      // Pada mode Supplier, seluruh baris otomatis memakai Bahan Murni tanpa Kemasan/CRN
      setModes((prev) => prev.map(() => "BAHAN"));
      watchedItems.forEach((it, idx) => {
        setValue(`items.${idx}.produkId`, "", { shouldValidate: false });
        setValue(`items.${idx}.crnPerUnit`, 0, { shouldValidate: false });
        setValue(`items.${idx}.kemasanDariKita`, false, {
          shouldValidate: false,
        });
        setValue(`items.${idx}.biayaKemasan`, 0, { shouldValidate: false });
        const bahanId = it?.bahanMurniId;
        if (bahanId && bahanMap.has(bahanId)) {
          const b = bahanMap.get(bahanId)!;
          if (!it?.hargaNegoSatuan || it.hargaNegoSatuan <= 0) {
            setValue(`items.${idx}.hargaNegoSatuan`, b.hppPerSatuan, {
              shouldValidate: false,
            });
          }
        }
      });
    } else {
      watchedItems.forEach((it, idx) => {
        if ((Number(it?.markupPersen) || 0) < 0) {
          setValue(`items.${idx}.markupPersen`, defaultMarkupPersen, {
            shouldValidate: false,
          });
        }
      });
    }
  };

  const produkMap = useMemo(
    () => new Map(effectiveProdukList.map((p) => [p.id, p])),
    [effectiveProdukList]
  );
  const bahanMap = useMemo(
    () => new Map(effectiveBahanList.map((b) => [b.id, b])),
    [effectiveBahanList]
  );

  // Map harga/HPP snapshot historis saat mode Edit:
  // - Super Admin: mempertahankan HPP snapshot asli penawaran lama
  // - Admin Penawaran (locked pricing): mempertahankan harga satuan dasar asli item pada SPH ini
  //   selama Wilayah Cabang tidak diganti (agar item lama tidak mendadak naik/turun mengikuti Global Margin baru)
  const historicalHppMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!initialData) return map;
    if (isLockedPricing && watchedCabangHargaId !== defaultCabangHargaId) {
      return map;
    }
    for (const oldItem of initialData.items) {
      if (oldItem.produkId) {
        map.set(`PRODUK:${oldItem.produkId}`, oldItem.hppSnapshot);
      } else if (oldItem.bahanMurniId) {
        map.set(`BAHAN:${oldItem.bahanMurniId}`, oldItem.hppSnapshot);
      }
    }
    return map;
  }, [initialData, isLockedPricing, watchedCabangHargaId, defaultCabangHargaId]);

  // Kalkulasi real-time per baris (Customer: Markup+Ongkir+Kemasan+CRN | Supplier: Harga Nego langsung)
  const rincianBaris = useMemo(() => {
    return watchedItems.map((it) => {
      let hppSnapshot = 0;
      let satuan = "Satuan";
      if (
        sumberPerusahaan === "CUSTOMER" &&
        it?.produkId &&
        produkMap.has(it.produkId)
      ) {
        const p = produkMap.get(it.produkId)!;
        hppSnapshot =
          historicalHppMap.get(`PRODUK:${it.produkId}`) ?? p.hppPerSatuan;
        satuan = p.satuanTarget;
      } else if (it?.bahanMurniId && bahanMap.has(it.bahanMurniId)) {
        const b = bahanMap.get(it.bahanMurniId)!;
        hppSnapshot =
          historicalHppMap.get(`BAHAN:${it.bahanMurniId}`) ?? b.hppPerSatuan;
        satuan = b.satuan;
      }

      if (sumberPerusahaan === "SUPPLIER") {
        const qty = Math.max(0, Number(it?.qty) || 0);
        const hargaNegoSatuan = toMoney(
          Math.max(0, Number(it?.hargaNegoSatuan) || 0)
        );
        const hargaJualFinal = toMoney(hargaNegoSatuan * qty);
        return {
          hppSnapshot: toMoney(hppSnapshot),
          ongkirPerSatuanEfektif: 0,
          totalOngkir: 0,
          hargaSatuanSetelahMarkup: hargaNegoSatuan,
          crnPerUnitEfektif: 0,
          totalCrn: 0,
          biayaKemasanSatuan: 0,
          qtyKemasanEfektif: 1,
          totalBiayaKemasan: 0,
          hargaJualFinal,
          hargaSatuanMelebur: hargaNegoSatuan,
          satuan,
        };
      }

      const hasil = hitungHargaJualItem({
        hppSnapshot,
        qty: Number(it?.qty) || 0,
        markupPersen: isLockedPricing ? 0 : Number(it?.markupPersen) || 0,
        ongkirPerSatuan: ongkirCabangAktif,
        crnPerUnit: Number(it?.crnPerUnit) || 0,
        kemasanDariKita: Boolean(it?.kemasanDariKita),
        biayaKemasan: Number(it?.biayaKemasan) || 0,
        qtyKemasan: Number(it?.qtyKemasan) || 1,
      });

      return {
        ...hasil,
        satuan,
      };
    });
  }, [
    watchedItems,
    produkMap,
    bahanMap,
    historicalHppMap,
    sumberPerusahaan,
    isLockedPricing,
    ongkirCabangAktif,
  ]);

  const ringkasan = useMemo(() => {
    const subtotal = toMoney(
      rincianBaris.reduce((sum, r) => sum + r.hargaJualFinal, 0)
    );
    const totalCrnSemua = toMoney(
      rincianBaris.reduce((sum, r) => sum + r.totalCrn, 0)
    );
    const pajakPersen = isLockedPricing
      ? Number(watchedPajakPersen) > 0
        ? Math.max(0, Number(lockedPpnPersen) || 0)
        : 0
      : Math.max(0, Number(watchedPajakPersen) || 0);
    const ppnMultiplier = pajakPersen > 0 ? 1 + pajakPersen / 100 : 1;
    // Samakan pembulatan per baris dengan generator PDF agar 100% identik
    const grandTotal = toMoney(
      rincianBaris.reduce(
        (sum, r) => sum + toMoney(r.hargaJualFinal * ppnMultiplier),
        0
      )
    );
    const nominalPajak = toMoney(grandTotal - subtotal);
    const totalModalHppAwal = toMoney(
      rincianBaris.reduce(
        (sum, r, i) => sum + r.hppSnapshot * (Number(watchedItems[i]?.qty) || 0),
        0
      )
    );
    const totalModalPlusTitipan = toMoney(
      rincianBaris.reduce(
        (sum, r, i) =>
          sum +
          r.hppSnapshot * (Number(watchedItems[i]?.qty) || 0) +
          r.totalOngkir +
          r.totalBiayaKemasan +
          r.totalCrn,
        0
      )
    );
    const estimasiLabaKotor = toMoney(subtotal - totalModalPlusTitipan);
    const estimasiPenghematanSupplier = toMoney(totalModalHppAwal - subtotal);

    return {
      subtotal,
      totalCrnSemua,
      pajakPersen,
      ppnMultiplier,
      nominalPajak,
      grandTotal,
      totalModalHppAwal,
      estimasiLabaKotor,
      estimasiPenghematanSupplier,
    };
  }, [rincianBaris, watchedPajakPersen, watchedItems, isLockedPricing, lockedPpnPersen]);

  const gantiModeBaris = (index: number, modeBaru: ModeItem) => {
    setModes((prev) => {
      const next = [...prev];
      next[index] = modeBaru;
      return next;
    });
    if (modeBaru === "PRODUK") {
      setValue(`items.${index}.bahanMurniId`, "", { shouldValidate: false });
    } else {
      setValue(`items.${index}.produkId`, "", { shouldValidate: false });
    }
    clearErrors([
      `items.${index}.produkId`,
      `items.${index}.bahanMurniId`,
    ]);
  };

  const tambahBaris = () => {
    const defaultMode: ModeItem =
      sumberPerusahaan === "SUPPLIER"
        ? "BAHAN"
        : produkList.length > 0
          ? "PRODUK"
          : "BAHAN";
    setModes((prev) => [...prev, defaultMode]);
    append({
      produkId: "",
      bahanMurniId: "",
      namaAlias: "",
      qty: 1,
      markupPersen:
        isLockedPricing || sumberPerusahaan === "SUPPLIER"
          ? 0
          : defaultMarkupPersen,
      hargaNegoSatuan: 0,
      crnPerUnit: 0,
      kemasanDariKita: false,
      namaKemasan: "",
      biayaKemasan: 0,
      qtyKemasan: 1,
    });
  };

  const hapusBaris = (index: number) => {
    if (fields.length <= 1) return;
    setModes((prev) => prev.filter((_, i) => i !== index));
    remove(index);
  };

  const onSubmit = async (data: SuratPenawaranInput) => {
    setServerError(null);
    setSuksesInfo(null);

    const payload: SuratPenawaranInput = { ...data };
    if (
      !initialData &&
      sumberPerusahaan === "CUSTOMER" &&
      data.status === "DRAFT" &&
      lemparSalesAktif
    ) {
      if (!lemparSalesId) {
        setServerError("Pilih akun Sales tujuan untuk melempar penawaran ini.");
        return;
      }
      if (!lemparTanggal) {
        setServerError("Tanggal jadwal kunjungan Sales wajib diisi.");
        return;
      }
      payload.lemparKeSales = {
        salesId: lemparSalesId,
        tanggalJadwal: lemparTanggal,
        catatanJadwal: lemparCatatan.trim() || undefined,
      };
    }

    const res = initialData
      ? await updatePenawaran(initialData.id, payload)
      : await createPenawaran(payload);
    if (!res.success) {
      setServerError(res.error);
      return;
    }

    setSuksesInfo({
      id: res.id,
      nomorSurat: res.nomorSurat,
      nomorKunjungan: res.nomorKunjungan,
    });
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {serverError && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
          <div>
            <div className="font-semibold">Gagal menyimpan penawaran</div>
            <div className="mt-0.5">{serverError}</div>
          </div>
        </div>
      )}

      {suksesInfo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={20} className="shrink-0 text-emerald-600" />
            <div>
              <span className="font-semibold">
                Surat Penawaran {suksesInfo.nomorSurat} berhasil{" "}
                {initialData ? "diperbarui" : "disimpan"}!
              </span>{" "}
              {suksesInfo.nomorKunjungan ? (
                <span className="font-semibold text-orange-800">
                  Sekaligus langsung dijadwalkan ke HP Sales ({suksesInfo.nomorKunjungan})!
                </span>
              ) : (
                "HPP, kemasan & CRN telah dikunci pada snapshot penawaran ini."
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`/api/penawaran/${suksesInfo.id}/pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
            >
              Cetak / Preview PDF
            </a>
            <button
              type="button"
              onClick={() => router.push("/penawaran")}
              className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
            >
              Lihat Daftar Penawaran
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* AREA 1: HEADER SURAT PENAWARAN (CUSTOMER, SALES, PIC, STATUS)     */}
      {/* ================================================================= */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              1. Informasi Header Penawaran
            </h2>
            <p className="text-xs text-slate-500">
              Identitas customer, PIC Customer, Nama Sales, Status Penawaran, dan catatan syarat penawaran.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-medium text-slate-600">
            {initialData
              ? `Nomor Surat: ${initialData.nomorSurat}`
              : "Nomor Otomatis: SPH/YYYY/MM/####"}
          </span>
        </div>

        {/* Toggle Switch Sumber Perusahaan (Khusus Super Admin) */}
        {!isLockedPricing && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="text-xs font-medium text-slate-600">
              Sumber Data Perusahaan Tujuan Penawaran:
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => gantiSumberPerusahaan("CUSTOMER")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  sumberPerusahaan === "CUSTOMER"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Building2 size={14} />
                Master Customer
              </button>
              <button
                type="button"
                onClick={() => gantiSumberPerusahaan("SUPPLIER")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                  sumberPerusahaan === "SUPPLIER"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Truck size={14} />
                Master Supplier
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div
            className={
              sumberPerusahaan === "CUSTOMER"
                ? "md:col-span-5"
                : "md:col-span-6"
            }
          >
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Nama Customer / Perusahaan <span className="text-red-500">*</span>
            </label>
            <input type="hidden" {...register("namaCustomer")} />
            <PerusahaanSearchSelect
              sumber={sumberPerusahaan}
              value={watchedNamaCustomer}
              customerList={customerList}
              supplierList={supplierList}
              onSelectCustomer={(c) => {
                setValue("namaCustomer", c.nama, { shouldValidate: true });
                setValue("picCustomer", c.pic ?? "", { shouldValidate: true });
                setValue("namaSales", c.sales ?? "", { shouldValidate: true });
              }}
              onSelectSupplier={(s) => {
                setValue("namaCustomer", s.namaPt, { shouldValidate: true });
                setValue("picCustomer", s.pic ?? "", { shouldValidate: true });
                setValue("namaSales", "", { shouldValidate: true });
              }}
              error={errors.namaCustomer?.message}
            />
          </div>

          <div
            className={
              sumberPerusahaan === "CUSTOMER"
                ? "md:col-span-4"
                : "md:col-span-6"
            }
          >
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {sumberPerusahaan === "CUSTOMER"
                ? "PIC Customer (Otomatis dari Master Customer)"
                : "PIC Supplier (Otomatis dari Master Supplier)"}
            </label>
            <input
              type="text"
              readOnly
              placeholder={
                sumberPerusahaan === "CUSTOMER"
                  ? "Terisi otomatis saat memilih Customer"
                  : "Terisi otomatis saat memilih Supplier"
              }
              {...register("picCustomer")}
              className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:outline-none"
            />
            {sumberPerusahaan === "SUPPLIER" && (
              <p className="mt-1 text-[11px] text-emerald-700">
                Mode Supplier: Tanda tangan PDF hanya mengambil{" "}
                <strong>PIC</strong> &amp; <strong>Karti</strong> (tanpa Sales).
              </p>
            )}
          </div>

          {sumberPerusahaan === "CUSTOMER" ? (
            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Nama Sales (Otomatis)
              </label>
              <input
                type="text"
                readOnly
                placeholder="Terisi otomatis dari Customer"
                {...register("namaSales")}
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:outline-none"
              />
            </div>
          ) : (
            <input type="hidden" {...register("namaSales")} />
          )}

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Tanggal Surat
            </label>
            <input
              type="date"
              {...register("tanggal")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isLockedPricing ? "Pajak / PPN" : "Pajak / PPN (%)"}
            </label>
            {isLockedPricing ? (
              <label
                className={cn(
                  "flex h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-sm font-semibold transition",
                  Number(watchedPajakPersen) > 0
                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-900"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                )}
              >
                <input
                  type="checkbox"
                  checked={Number(watchedPajakPersen) > 0}
                  onChange={(e) =>
                    setValue("pajakPersen", e.target.checked ? 1 : 0, {
                      shouldValidate: true,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>
                  {Number(watchedPajakPersen) > 0
                    ? "Gunakan PPN (Incl. PPN)"
                    : "Tanpa PPN (Excl. PPN)"}
                </span>
              </label>
            ) : (
              <>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    min={0}
                    max={100}
                    {...register("pajakPersen", { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-3.5 pr-8 text-sm font-medium focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    %
                  </span>
                </div>
                {errors.pajakPersen && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.pajakPersen.message}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Status Penawaran
            </label>
            <select
              {...register("status")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="DRAFT">DRAFT (Dalam Negosiasi)</option>
              <option value="DEAL">
                {sumberPerusahaan === "SUPPLIER"
                  ? "DEAL (Disetujui Supplier — Auto Update Harga Bahan)"
                  : "DEAL (Disetujui Customer)"}
              </option>
            </select>
          </div>

          {sumberPerusahaan === "CUSTOMER" && cabangs.length > 1 && (
            <div className="md:col-span-12">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Wilayah / Cabang Harga Katalog
              </label>
              <select
                {...register("cabangHargaId")}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 sm:max-w-sm"
              >
                {cabangs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isLockedPricing
                      ? `Cabang ${c.nama} (${c.kode})`
                      : `Cabang ${c.nama} (${c.kode})${
                          (c.tambahanOngkirPerSatuan ?? 0) > 0
                            ? ` · +${formatRupiah(c.tambahanOngkirPerSatuan ?? 0)}/satuan`
                            : " · Pusat"
                        }`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md:col-span-12">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Catatan / Termin Pembayaran (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Contoh: Harga franco gudang pembeli. Pembayaran TOP 30 hari setelah barang diterima."
              {...register("catatan")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          {/* Opsi Langsung Lempar & Jadwalkan ke HP Sales */}
          {!initialData &&
            sumberPerusahaan === "CUSTOMER" &&
            watchedStatus === "DRAFT" &&
            salesOptions.length > 0 && (
              <div className="md:col-span-12">
                <div
                  className={cn(
                    "rounded-2xl border p-4 transition",
                    lemparSalesAktif
                      ? "border-orange-300 bg-orange-50/70"
                      : "border-slate-200 bg-slate-50/70"
                  )}
                >
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={lemparSalesAktif}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setLemparSalesAktif(checked);
                        if (checked) {
                          const targetId = lemparSalesId || salesOptions[0]?.id || "";
                          setLemparSalesId(targetId);
                          const s = salesOptions.find((x) => x.id === targetId);
                          if (s) {
                            setValue("namaSales", s.nama, {
                              shouldValidate: false,
                            });
                          }
                        }
                      }}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-orange-600"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <Send size={14} className="text-orange-600" />
                        Langsung Lempar &amp; Jadwalkan Kunjungan Penawaran ke Sales
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Saat surat penawaran disimpan, otomatis membuat jadwal{" "}
                        <strong>Penawaran Harga</strong> di HP Sales &amp; menyinkronkan Nama Sales pada PDF.
                      </p>
                    </div>
                  </label>

                  {lemparSalesAktif && (
                    <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-orange-200/80 pt-3.5 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <label className="mb-1 block text-xs font-semibold text-orange-950">
                          Pilih Akun Sales *
                        </label>
                        <select
                          value={lemparSalesId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setLemparSalesId(nextId);
                            const s = salesOptions.find((x) => x.id === nextId);
                            if (s) {
                              setValue("namaSales", s.nama, {
                                shouldValidate: false,
                              });
                            }
                          }}
                          className="w-full rounded-xl border border-orange-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-orange-500 focus:outline-none"
                        >
                          <option value="">-- Pilih Akun Sales --</option>
                          {salesOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nama} (@{s.username})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-xs font-semibold text-orange-950">
                          Tanggal Jadwal *
                        </label>
                        <input
                          type="date"
                          value={lemparTanggal}
                          onChange={(e) => setLemparTanggal(e.target.value)}
                          className="w-full rounded-xl border border-orange-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-4">
                        <label className="mb-1 block text-xs font-semibold text-orange-950">
                          Catatan untuk Sales (Opsional)
                        </label>
                        <input
                          type="text"
                          value={lemparCatatan}
                          onChange={(e) => setLemparCatatan(e.target.value)}
                          placeholder="Misal: Temui Pak Anton jam 10.00..."
                          className="w-full rounded-xl border border-orange-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* AREA 2: TENGAH — DYNAMIC ITEMS (CUSTOMER vs NEGO SUPPLIER)        */}
      {/* ================================================================= */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {sumberPerusahaan === "SUPPLIER"
                ? "2. Daftar Bahan Murni yang Dinego ke Supplier"
                : "2. Daftar Barang Penawaran (Dynamic B2B Items)"}
            </h2>
            <p className="text-xs text-slate-500">
              {sumberPerusahaan === "SUPPLIER" ? (
                <>
                  Pilih <strong>Bahan Murni</strong>, tentukan Qty, dan ketik{" "}
                  <strong>Harga Nego / Ajuan per Satuan (Rp)</strong> tanpa
                  mengubah Master Bahan Murni selama masih <code>DRAFT</code>.
                  Saat status diubah ke <code>DEAL</code>, harga di Master Bahan
                  Murni &amp; Riwayat Harga otomatis ter-update!
                </>
              ) : isLockedPricing ? (
                <>
                  Pilih barang dari Katalog Harga resmi, tentukan Qty,{" "}
                  <strong>CRN per Satuan</strong>, dan opsi kemasan.
                </>
              ) : (
                <>
                  Pilih mode <strong>Produk Racikan</strong> atau{" "}
                  <strong>Bahan Murni</strong>, tentukan Qty, Markup (%),{" "}
                  <strong>CRN per Satuan</strong>, dan opsi kemasan.
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={tambahBaris}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus size={15} />
            Tambah Baris Barang
          </button>
        </div>

        <div className="space-y-4">
          {fields.map((field, index) => {
            const mode: ModeItem =
              sumberPerusahaan === "SUPPLIER"
                ? "BAHAN"
                : (modes[index] ?? "PRODUK");
            const itemWatch = watchedItems[index];
            const kalkulasi = rincianBaris[index] ?? {
              hppSnapshot: 0,
              ongkirPerSatuanEfektif: 0,
              totalOngkir: 0,
              hargaSatuanSetelahMarkup: 0,
              crnPerUnitEfektif: 0,
              totalCrn: 0,
              biayaKemasanSatuan: 0,
              qtyKemasanEfektif: 1,
              totalBiayaKemasan: 0,
              hargaJualFinal: 0,
              hargaSatuanMelebur: 0,
              satuan: "Satuan",
            };
            const itemError = errors.items?.[index];
            const selisihNegoPerUnit = toMoney(
              kalkulasi.hppSnapshot - kalkulasi.hargaSatuanMelebur
            );
            const selisihNegoTotal = toMoney(
              selisihNegoPerUnit * (Number(itemWatch?.qty) || 0)
            );
            const selisihNegoPersen =
              kalkulasi.hppSnapshot > 0
                ? Number(
                    (
                      ((kalkulasi.hargaSatuanMelebur - kalkulasi.hppSnapshot) /
                        kalkulasi.hppSnapshot) *
                      100
                    ).toFixed(1)
                  )
                : 0;

            return (
              <div
                key={field.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-slate-300"
              >
                {/* Baris Atas: Nomor Urut + Toggle Switch XOR + Tombol Hapus */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {index + 1}
                    </span>

                    {sumberPerusahaan === "SUPPLIER" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                        <Package size={14} />
                        Bahan Murni (Mode Nego Harga Supplier)
                      </span>
                    ) : isLockedPricing ? (
                      <span className="text-xs font-semibold text-slate-600">
                        Item Barang #{index + 1}
                      </span>
                    ) : (
                      <div
                        role="group"
                        aria-label="Pilih tipe barang"
                        className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
                      >
                        <button
                          type="button"
                          onClick={() => gantiModeBaris(index, "PRODUK")}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                            mode === "PRODUK"
                              ? "bg-blue-600 text-white shadow-2xs"
                              : "text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          <FlaskConical size={14} />
                          Produk Racikan
                        </button>
                        <button
                          type="button"
                          onClick={() => gantiModeBaris(index, "BAHAN")}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                            mode === "BAHAN"
                              ? "bg-amber-600 text-white shadow-2xs"
                              : "text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          <Package size={14} />
                          Bahan Murni
                        </button>
                      </div>
                    )}
                  </div>

                  {fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => hapusBaris(index)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                      Hapus
                    </button>
                  )}
                </div>

                {sumberPerusahaan === "SUPPLIER" ? (
                  /* ==================== MODE NEGO SUPPLIER ==================== */
                  <>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      {/* Pilih Bahan Murni */}
                      <div className="min-w-0 md:col-span-5">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Pilih Bahan Murni <span className="text-red-500">*</span>
                        </label>
                        <KatalogSearchSelect
                          mode="BAHAN"
                          value={itemWatch?.bahanMurniId ?? ""}
                          preferredSupplierName={watchedNamaCustomer}
                          onChange={(id) => {
                            setValue(`items.${index}.bahanMurniId`, id, {
                              shouldValidate: true,
                            });
                            setValue(`items.${index}.produkId`, "", {
                              shouldValidate: false,
                            });
                            const b = bahanMap.get(id);
                            if (b) {
                              setValue(
                                `items.${index}.hargaNegoSatuan`,
                                b.hppPerSatuan,
                                { shouldValidate: true }
                              );
                            }
                          }}
                          produkList={produkList}
                          bahanList={bahanList}
                          error={
                            itemError?.bahanMurniId?.message ??
                            itemError?.produkId?.message
                          }
                        />
                      </div>

                      {/* Qty */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Kuantitas (Qty) <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            min={0.1}
                            {...register(`items.${index}.qty`, {
                              valueAsNumber: true,
                            })}
                            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3 pr-14 text-sm font-medium focus:border-slate-900 focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {kalkulasi.satuan}
                          </span>
                        </div>
                        {itemError?.qty && (
                          <p className="mt-1 text-xs text-red-600">
                            {itemError.qty.message}
                          </p>
                        )}
                      </div>

                      {/* Harga Patokan Supplier Saat Ini (Read-Only) */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Harga Supplier Saat Ini
                        </label>
                        <div className="flex h-[42px] items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3 font-mono text-xs font-semibold text-slate-600">
                          <span>{formatRupiah(kalkulasi.hppSnapshot)}</span>
                          <span className="text-[10px] text-slate-400">
                            /{kalkulasi.satuan}
                          </span>
                        </div>
                      </div>

                      {/* Harga Nego / Ajuan per Satuan (Rp) */}
                      <div className="md:col-span-3">
                        <label className="mb-1 block text-xs font-semibold text-emerald-800">
                          Harga Nego / Ajuan per {kalkulasi.satuan} (Rp){" "}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          step="any"
                          min={1}
                          placeholder="Ketik harga nego..."
                          {...register(`items.${index}.hargaNegoSatuan`, {
                            valueAsNumber: true,
                          })}
                          className={cn(
                            "w-full rounded-xl border bg-white px-3 py-2.5 font-mono text-sm font-bold text-emerald-900 focus:outline-none focus:ring-2",
                            itemError?.hargaNegoSatuan
                              ? "border-red-300 focus:ring-red-500/20"
                              : "border-emerald-400 focus:border-emerald-600 focus:ring-emerald-500/20"
                          )}
                        />
                        {itemError?.hargaNegoSatuan && (
                          <p className="mt-1 text-xs text-red-600">
                            {itemError.hargaNegoSatuan.message}
                          </p>
                        )}
                      </div>

                      {/* Nama Alias / Pelabelan Custom di PDF (Opsional) */}
                      <div className="md:col-span-12">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Nama Tercetak di PDF / Pelabelan Custom (Opsional — Riwayat tetap masuk ke bahan asli)
                        </label>
                        <input
                          type="text"
                          placeholder="Kosongkan jika sama dengan nama asli bahan, atau ketik nama label yang diinginkan di PDF..."
                          {...register(`items.${index}.namaAlias`)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Strip Preview Kalkulasi Nego Supplier */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-white px-3.5 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                        <span>
                          Harga Awal:{" "}
                          <strong className="font-mono text-slate-800">
                            {formatRupiah(kalkulasi.hppSnapshot)}
                          </strong>
                          /{kalkulasi.satuan}
                        </span>
                        <span>•</span>
                        <span className="text-emerald-700">
                          Harga Nego:{" "}
                          <strong className="font-mono">
                            {formatRupiah(kalkulasi.hargaSatuanMelebur)}
                          </strong>
                          /{kalkulasi.satuan}
                        </span>
                        {kalkulasi.hppSnapshot > 0 &&
                          kalkulasi.hargaSatuanMelebur > 0 && (
                            <>
                              <span>•</span>
                              {selisihNegoPerUnit > 0 ? (
                                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                                  Turun {formatRupiah(selisihNegoPerUnit)}/
                                  {kalkulasi.satuan} ({selisihNegoPersen}%) ·
                                  Hemat {formatRupiah(selisihNegoTotal)}
                                </span>
                              ) : selisihNegoPerUnit < 0 ? (
                                <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                                  Naik{" "}
                                  {formatRupiah(Math.abs(selisihNegoPerUnit))}/
                                  {kalkulasi.satuan} (+{selisihNegoPersen}%)
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  Sama dengan harga patokan saat ini
                                </span>
                              )}
                            </>
                          )}
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500">
                          Total Baris Nego:{" "}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {formatRupiah(kalkulasi.hargaJualFinal)}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  /* ==================== MODE NORMAL CUSTOMER ==================== */
                  <>
                    {/* Grid Utama: Pilihan Barang, Qty, (Markup jika Super Admin), CRN per Satuan, dan Switch Kemasan */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                      {/* Pilihan Barang (Unified untuk Admin Penawaran, XOR Produk/Bahan untuk Super Admin) */}
                      <div className={isLockedPricing ? "min-w-0 md:col-span-6" : "min-w-0 md:col-span-4"}>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          {isLockedPricing
                            ? "Pilih Barang"
                            : mode === "PRODUK"
                              ? "Pilih Produk Racikan"
                              : "Pilih Bahan Murni"}{" "}
                          <span className="text-red-500">*</span>
                        </label>

                        {isLockedPricing ? (
                          <KatalogSearchSelect
                            mode="ALL"
                            value={
                              itemWatch?.produkId
                                ? `PRODUK:${itemWatch.produkId}`
                                : itemWatch?.bahanMurniId
                                  ? `BAHAN:${itemWatch.bahanMurniId}`
                                  : ""
                            }
                            onChange={(val) => {
                              if (val.startsWith("PRODUK:")) {
                                setValue(
                                  `items.${index}.produkId`,
                                  val.slice("PRODUK:".length),
                                  { shouldValidate: true }
                                );
                                setValue(`items.${index}.bahanMurniId`, "", {
                                  shouldValidate: false,
                                });
                              } else if (val.startsWith("BAHAN:")) {
                                setValue(
                                  `items.${index}.bahanMurniId`,
                                  val.slice("BAHAN:".length),
                                  { shouldValidate: true }
                                );
                                setValue(`items.${index}.produkId`, "", {
                                  shouldValidate: false,
                                });
                              }
                            }}
                            produkList={effectiveProdukList}
                            bahanList={effectiveBahanList}
                            isLockedPricing={true}
                            error={
                              itemError?.produkId?.message ??
                              itemError?.bahanMurniId?.message
                            }
                          />
                        ) : mode === "PRODUK" ? (
                          <KatalogSearchSelect
                            mode="PRODUK"
                            value={itemWatch?.produkId ?? ""}
                            onChange={(id) => {
                              setValue(`items.${index}.produkId`, id, {
                                shouldValidate: true,
                              });
                              setValue(`items.${index}.bahanMurniId`, "", {
                                shouldValidate: false,
                              });
                            }}
                            produkList={effectiveProdukList}
                            bahanList={effectiveBahanList}
                            isLockedPricing={isLockedPricing}
                            error={itemError?.produkId?.message}
                          />
                        ) : (
                          <KatalogSearchSelect
                            mode="BAHAN"
                            value={itemWatch?.bahanMurniId ?? ""}
                            onChange={(id) => {
                              setValue(`items.${index}.bahanMurniId`, id, {
                                shouldValidate: true,
                              });
                              setValue(`items.${index}.produkId`, "", {
                                shouldValidate: false,
                              });
                            }}
                            produkList={effectiveProdukList}
                            bahanList={effectiveBahanList}
                            isLockedPricing={isLockedPricing}
                            error={
                              itemError?.bahanMurniId?.message ??
                              itemError?.produkId?.message
                            }
                          />
                        )}
                      </div>

                      {/* Qty */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Kuantitas (Qty) <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            step="any"
                            min={0.1}
                            {...register(`items.${index}.qty`, {
                              valueAsNumber: true,
                            })}
                            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3 pr-14 text-sm font-medium focus:border-slate-900 focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {kalkulasi.satuan}
                          </span>
                        </div>
                        {itemError?.qty && (
                          <p className="mt-1 text-xs text-red-600">
                            {itemError.qty.message}
                          </p>
                        )}
                      </div>

                      {/* Markup Persen (Khusus Super Admin — Admin dikunci dari Katalog Harga) */}
                      {!isLockedPricing && (
                        <div className="md:col-span-2">
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Markup (%) <span className="text-red-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              step="any"
                              min={0}
                              {...register(`items.${index}.markupPersen`, {
                                valueAsNumber: true,
                              })}
                              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3 pr-8 text-sm font-medium focus:border-slate-900 focus:outline-none"
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                              %
                            </span>
                          </div>
                          {itemError?.markupPersen && (
                            <p className="mt-1 text-xs text-red-600">
                              {itemError.markupPersen.message}
                            </p>
                          )}
                        </div>
                      )}

                      {/* CRN per Satuan (Rp) */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          CRN per Satuan (Rp)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          placeholder="0"
                          {...register(`items.${index}.crnPerUnit`, {
                            valueAsNumber: true,
                          })}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm font-medium focus:border-slate-900 focus:outline-none"
                        />
                        {itemError?.crnPerUnit && (
                          <p className="mt-1 text-xs text-red-600">
                            {itemError.crnPerUnit.message}
                          </p>
                        )}
                      </div>

                      {/* Switch Kemasan Dari Kita */}
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Opsi Kemasan
                        </label>
                        <label
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition",
                            itemWatch?.kemasanDariKita
                              ? "border-blue-300 bg-blue-50/70 text-blue-900"
                              : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                          )}
                        >
                          <input
                            type="checkbox"
                            {...register(`items.${index}.kemasanDariKita`, {
                              onChange: (e) => {
                                if (!e.target.checked) {
                                  setValue(`items.${index}.namaKemasan`, "", {
                                    shouldValidate: false,
                                  });
                                  setValue(`items.${index}.biayaKemasan`, 0, {
                                    shouldValidate: false,
                                  });
                                  setValue(`items.${index}.qtyKemasan`, 1, {
                                    shouldValidate: false,
                                  });
                                  clearErrors([
                                    `items.${index}.namaKemasan`,
                                    `items.${index}.biayaKemasan`,
                                    `items.${index}.qtyKemasan`,
                                  ]);
                                }
                              },
                            })}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                          <Box size={14} className="shrink-0 text-slate-500" />
                          <span className="truncate">Kemasan kita</span>
                        </label>
                      </div>

                      {/* Nama Alias / Pelabelan Custom di PDF (Opsional) */}
                      <div className="md:col-span-12">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                          Nama Tercetak di PDF / Request Customer (Opsional — misal pilih IPA tapi di PDF ingin tertulis &ldquo;Methanol&rdquo;, riwayat tetap di IPA)
                        </label>
                        <input
                          type="text"
                          placeholder="Kosongkan jika sama dengan nama asli barang, atau ketik nama alias yang diminta customer..."
                          {...register(`items.${index}.namaAlias`)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Panel 3 Input Berjejer Multi-Kemasan */}
                    {itemWatch?.kemasanDariKita && (
                      <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-semibold text-blue-900">
                            Rincian Multi-Kemasan (Nama Kemasan, Harga Satuan &amp; Jumlah)
                          </span>
                          <span className="font-mono text-xs font-semibold text-blue-800">
                            Subtotal Kemasan:{" "}
                            {formatRupiah(kalkulasi.biayaKemasanSatuan)} &times;{" "}
                            {kalkulasi.qtyKemasanEfektif} ={" "}
                            {formatRupiah(kalkulasi.totalBiayaKemasan)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                          <div className="md:col-span-5">
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Nama Kemasan (cth: Drum 100L){" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Contoh: Drum 100L / Jerigen 20L"
                              {...register(`items.${index}.namaKemasan`)}
                              className={cn(
                                "w-full rounded-lg border bg-white px-3 py-2 text-xs font-medium focus:outline-none",
                                itemError?.namaKemasan
                                  ? "border-red-300 focus:border-red-500"
                                  : "border-slate-300 focus:border-slate-900"
                              )}
                            />
                            {itemError?.namaKemasan && (
                              <p className="mt-1 text-[11px] text-red-600">
                                {itemError.namaKemasan.message}
                              </p>
                            )}
                          </div>

                          <div className="md:col-span-4">
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Harga Satuan Kemasan (Rp){" "}
                              <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              placeholder="Contoh: 150000"
                              {...register(`items.${index}.biayaKemasan`, {
                                valueAsNumber: true,
                              })}
                              className={cn(
                                "w-full rounded-lg border bg-white px-3 py-2 text-xs font-medium focus:outline-none",
                                itemError?.biayaKemasan
                                  ? "border-red-300 focus:border-red-500"
                                  : "border-slate-300 focus:border-slate-900"
                              )}
                            />
                            {itemError?.biayaKemasan && (
                              <p className="mt-1 text-[11px] text-red-600">
                                {itemError.biayaKemasan.message}
                              </p>
                            )}
                          </div>

                          <div className="md:col-span-3">
                            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                              Qty Kemasan <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              step="1"
                              min={1}
                              placeholder="1"
                              {...register(`items.${index}.qtyKemasan`, {
                                valueAsNumber: true,
                              })}
                              className={cn(
                                "w-full rounded-lg border bg-white px-3 py-2 text-xs font-medium focus:outline-none",
                                itemError?.qtyKemasan
                                  ? "border-red-300 focus:border-red-500"
                                  : "border-slate-300 focus:border-slate-900"
                              )}
                            />
                            {itemError?.qtyKemasan && (
                              <p className="mt-1 text-[11px] text-red-600">
                                {itemError.qtyKemasan.message}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Strip Preview Kalkulasi Baris */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                        {isLockedPricing ? (
                          <span>
                            Harga Katalog:{" "}
                            <strong className="font-mono text-slate-800">
                              {formatRupiah(kalkulasi.hargaSatuanSetelahMarkup)}
                            </strong>
                            /{kalkulasi.satuan}
                          </span>
                        ) : (
                          <>
                            <span>
                              HPP:{" "}
                              <strong className="font-mono text-slate-800">
                                {formatRupiah(kalkulasi.hppSnapshot)}
                              </strong>
                              /{kalkulasi.satuan}
                            </span>
                            <span>•</span>
                            <span>
                              +Markup ({Number(itemWatch?.markupPersen) || 0}%):{" "}
                              <strong className="font-mono text-slate-800">
                                {formatRupiah(kalkulasi.hargaSatuanSetelahMarkup)}
                              </strong>
                            </span>
                            {kalkulasi.ongkirPerSatuanEfektif > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-amber-700">
                                  +Ongkir:{" "}
                                  <strong className="font-mono">
                                    {formatRupiah(kalkulasi.ongkirPerSatuanEfektif)}/
                                    {kalkulasi.satuan}
                                  </strong>
                                </span>
                              </>
                            )}
                          </>
                        )}
                        {kalkulasi.crnPerUnitEfektif > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-purple-700">
                              +CRN:{" "}
                              <strong className="font-mono">
                                {formatRupiah(kalkulasi.crnPerUnitEfektif)}/
                                {kalkulasi.satuan} (&Sigma;{" "}
                                {formatRupiah(kalkulasi.totalCrn)})
                              </strong>
                            </span>
                          </>
                        )}
                        {itemWatch?.kemasanDariKita && (
                          <>
                            <span>•</span>
                            <span>
                              +Kemasan ({kalkulasi.qtyKemasanEfektif}x):{" "}
                              <strong className="font-mono text-slate-800">
                                {formatRupiah(kalkulasi.totalBiayaKemasan)}
                              </strong>
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="text-blue-700">
                          Harga Satuan PDF
                          {ringkasan.pajakPersen > 0 ? " (Incl. PPN)" : ""}:{" "}
                          <strong className="font-mono">
                            {formatRupiah(
                              (Number(itemWatch?.qty) || 0) > 0
                                ? toMoney(
                                    toMoney(
                                      kalkulasi.hargaJualFinal *
                                        ringkasan.ppnMultiplier
                                    ) / (Number(itemWatch?.qty) || 1)
                                  )
                                : 0
                            )}
                            /{kalkulasi.satuan}
                          </strong>
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500">
                          Total Baris
                          {ringkasan.pajakPersen > 0 ? " (Incl. PPN)" : ""}:{" "}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {formatRupiah(
                            toMoney(
                              kalkulasi.hargaJualFinal * ringkasan.ppnMultiplier
                            )
                          )}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ================================================================= */}
      {/* AREA 3: FOOTER (LIVE SUMMARY & SUBMIT)                            */}
      {/* ================================================================= */}
      <section className="flex flex-col items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div className="flex items-start gap-3 text-xs text-slate-500">
          <Calculator size={18} className="mt-0.5 shrink-0 text-slate-400" />
          <div>
            {sumberPerusahaan === "SUPPLIER" ? (
              <>
                <div className="font-semibold text-emerald-800">
                  Sinkronisasi Otomatis Harga Bahan Murni &amp; Price Ledger Saat DEAL
                </div>
                <p className="mt-0.5 max-w-md">
                  Selama status masih <strong>DRAFT</strong>, harga di Master
                  Bahan Murni tidak berubah. Begitu status diubah menjadi{" "}
                  <strong>DEAL</strong>, sistem otomatis meng-update{" "}
                  <code>hargaSupplier</code> ke Harga Nego ini dan mencatat harga
                  lamanya ke Riwayat Harga.
                </p>
              </>
            ) : isLockedPricing ? (
              <>
                <div className="font-semibold text-slate-700">
                  Harga Katalog Resmi, Multi-Kemasan &amp; CRN
                </div>
                <p className="mt-0.5 max-w-md">
                  Harga dasar otomatis mengikuti Katalog Harga resmi yang
                  ditetapkan manajemen. Biaya Kemasan dan CRN otomatis melebur
                  ke dalam Harga Satuan pada dokumen PDF.
                </p>
              </>
            ) : (
              <>
                <div className="font-semibold text-slate-700">
                  Proteksi Server-Side HPP, Multi-Kemasan &amp; CRN
                </div>
                <p className="mt-0.5 max-w-md">
                  Rumus final server:{" "}
                  <code>
                    (hppSnapshot &times; (1 + markup%) &times; qty) +
                    totalBiayaKemasan + (crnPerUnit &times; qty)
                  </code>
                  . Di PDF, seluruh komponen melebur otomatis ke dalam Harga
                  Satuan.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="w-full space-y-2 rounded-2xl bg-slate-900 p-4 text-white md:w-96">
          {sumberPerusahaan === "SUPPLIER" && (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Harga Awal Supplier</span>
              <span className="font-mono">
                {formatRupiah(ringkasan.totalModalHppAwal)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>
              {sumberPerusahaan === "SUPPLIER"
                ? `Subtotal Pengajuan Nego (${fields.length} item)`
                : `Subtotal (${fields.length} item)`}
            </span>
            <span className="font-mono font-semibold text-white">
              {formatRupiah(ringkasan.subtotal)}
            </span>
          </div>
          {sumberPerusahaan === "CUSTOMER" && ringkasan.totalCrnSemua > 0 && (
            <div className="flex items-center justify-between text-xs text-purple-300">
              <span>Total Titipan CRN (Internal)</span>
              <span className="font-mono font-semibold">
                {formatRupiah(ringkasan.totalCrnSemua)}
              </span>
            </div>
          )}
          {isLockedPricing ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Status PPN</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    ringkasan.pajakPersen > 0
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-700 text-slate-300"
                  )}
                >
                  {ringkasan.pajakPersen > 0
                    ? "Include PPN"
                    : "Tanpa PPN (Excl. PPN)"}
                </span>
              </div>
              {ringkasan.pajakPersen > 0 && (
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>PPN</span>
                  <span className="font-mono font-semibold text-white">
                    +{formatRupiah(ringkasan.nominalPajak)}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Pajak ({ringkasan.pajakPersen}%)</span>
              <span className="font-mono font-semibold text-white">
                {formatRupiah(ringkasan.nominalPajak)}
              </span>
            </div>
          )}
          {!isLockedPricing &&
            (sumberPerusahaan === "SUPPLIER" ? (
              <div className="flex items-center justify-between text-xs text-emerald-300/90">
                <span>Estimasi Penghematan Nego</span>
                <span className="font-mono font-semibold">
                  {ringkasan.estimasiPenghematanSupplier >= 0
                    ? `Hemat ${formatRupiah(ringkasan.estimasiPenghematanSupplier)}`
                    : `-${formatRupiah(Math.abs(ringkasan.estimasiPenghematanSupplier))}`}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-between text-xs text-emerald-300/90">
                <span>Estimasi Margin Bersih Kita</span>
                <span className="font-mono font-semibold">
                  +{formatRupiah(ringkasan.estimasiLabaKotor)}
                </span>
              </div>
            ))}
          <div className="flex items-center justify-between border-t border-slate-700 pt-2">
            <span className="text-sm font-semibold">
              {ringkasan.pajakPersen > 0
                ? "Grand Total (Incl. PPN)"
                : "Grand Total (Excl. PPN)"}
            </span>
            <span className="font-mono text-lg font-bold text-emerald-400">
              {formatRupiah(ringkasan.grandTotal)}
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
          >
            <Save size={17} />
            {isSubmitting
              ? "Menyimpan Penawaran..."
              : initialData
                ? "Simpan Perubahan Penawaran"
                : "Simpan Penawaran"}
          </button>
        </div>
      </section>
    </form>
  );
}
