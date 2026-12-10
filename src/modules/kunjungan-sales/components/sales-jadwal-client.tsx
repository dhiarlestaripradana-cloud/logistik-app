"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Plus,
  ChevronRight,
  Calendar,
  FileText,
  X,
  Trash2,
  UserPlus,
  Users,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { buatKunjunganDadakanBatch } from "../actions";
import type {
  KunjunganSalesDTO,
  OpsiCustomerSalesDTO,
} from "../queries";
import { KATEGORI_LABEL, type KategoriKunjungan } from "../schema";

function kategoriBadge(k: KategoriKunjungan) {
  if (k === "VISIT") return "bg-blue-100 text-blue-800";
  if (k === "TRIAL") return "bg-purple-100 text-purple-800";
  return "bg-orange-100 text-orange-800";
}

type TujuanDadakanRow = {
  mode: "TERDAFTAR" | "BARU";
  customerId: string;
  namaBaru: string;
  wilayahBaru: string;
  alamatBaru: string;
  picBaru: string;
  teleponBaru: string;
  catatanJadwal: string;
};

const makeEmptyTujuan = (): TujuanDadakanRow => ({
  mode: "TERDAFTAR",
  customerId: "",
  namaBaru: "",
  wilayahBaru: "",
  alamatBaru: "",
  picBaru: "",
  teleponBaru: "",
  catatanJadwal: "",
});

export function SalesJadwalClient({
  jadwalAktif,
  customers,
}: {
  jadwalAktif: KunjunganSalesDTO[];
  customers: OpsiCustomerSalesDTO[];
}) {
  const router = useRouter();
  const [activeKategori, setActiveKategori] = useState<KategoriKunjungan>(() => {
    if (jadwalAktif.some((k) => k.kategori === "VISIT")) return "VISIT";
    if (jadwalAktif.some((k) => k.kategori === "TRIAL")) return "TRIAL";
    if (jadwalAktif.some((k) => k.kategori === "PENAWARAN")) return "PENAWARAN";
    return "VISIT";
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [infoSukses, setInfoSukses] = useState<string | null>(null);

  const countByKategori = useMemo(
    () => ({
      VISIT: jadwalAktif.filter((k) => k.kategori === "VISIT").length,
      TRIAL: jadwalAktif.filter((k) => k.kategori === "TRIAL").length,
      PENAWARAN: jadwalAktif.filter((k) => k.kategori === "PENAWARAN").length,
    }),
    [jadwalAktif]
  );

  const jadwalTampil = useMemo(
    () => jadwalAktif.filter((k) => k.kategori === activeKategori),
    [jadwalAktif, activeKategori]
  );
  const [tujuanList, setTujuanList] = useState<TujuanDadakanRow[]>([
    makeEmptyTujuan(),
  ]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: c.id,
        label: c.nama,
        sublabel: `${c.kodeCustomer} · ${c.wilayah}`,
        searchText: `${c.kodeCustomer} ${c.nama} ${c.wilayah} ${c.alamat ?? ""}`,
      })),
    [customers]
  );

  const updateTujuan = (idx: number, patch: Partial<TujuanDadakanRow>) => {
    setTujuanList((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const addTujuan = () => {
    setTujuanList((prev) => [...prev, makeEmptyTujuan()]);
  };

  const removeTujuan = (idx: number) => {
    setTujuanList((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
    );
  };

  const adaCustomerBaru = tujuanList.some((r) => r.mode === "BARU");

  const buatDadakan = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    for (let i = 0; i < tujuanList.length; i++) {
      const row = tujuanList[i]!;
      if (row.mode === "BARU") {
        if (row.namaBaru.trim().length < 2) {
          setErr(`Customer #${i + 1}: Nama customer / PT wajib diisi.`);
          return;
        }
        if (row.wilayahBaru.trim().length < 2) {
          setErr(`Customer #${i + 1}: Wilayah wajib diisi.`);
          return;
        }
        if (row.picBaru.trim().length < 2) {
          setErr(`Customer #${i + 1}: Nama PIC customer wajib diisi.`);
          return;
        }
        if (row.teleponBaru.trim().length < 6) {
          setErr(`Customer #${i + 1}: Nomor telepon / WA wajib diisi.`);
          return;
        }
        if (row.alamatBaru.trim().length < 5) {
          setErr(`Customer #${i + 1}: Alamat lengkap wajib diisi.`);
          return;
        }
      } else if (!row.customerId) {
        setErr(`Customer #${i + 1} wajib dipilih terlebih dahulu.`);
        return;
      }
    }

    startTransition(async () => {
      const res = await buatKunjunganDadakanBatch({
        tujuan: tujuanList.map((row) =>
          row.mode === "BARU"
            ? {
                mode: "BARU" as const,
                customerBaru: {
                  nama: row.namaBaru.trim(),
                  wilayah: row.wilayahBaru.trim(),
                  alamat: row.alamatBaru.trim(),
                  pic: row.picBaru.trim(),
                  telepon: row.teleponBaru.trim(),
                },
                catatanJadwal: row.catatanJadwal || undefined,
              }
            : {
                mode: "TERDAFTAR" as const,
                customerId: row.customerId,
                catatanJadwal: row.catatanJadwal || undefined,
              }
        ),
      });
      if (!res.success) {
        setErr(res.error ?? "Gagal membuat kunjungan visit dadakan.");
        return;
      }
      setModalOpen(false);
      setTujuanList([makeEmptyTujuan()]);
      setActiveKategori("VISIT");

      if (res.hasPendingCustomer) {
        setInfoSukses(
          "Pengajuan customer baru berhasil dikirim ke Super Admin. Setelah diverifikasi (OK), kunjungan langsung bisa diabsen."
        );
      } else {
        setInfoSukses(null);
        // Jika hanya 1 customer terdaftar -> langsung ke halaman absen
        if ((res.count ?? 1) === 1 && res.id) {
          router.push(`/sales/${res.id}`);
        }
      }
      router.refresh();
    });
  };

  const tabMeta: Array<{
    key: KategoriKunjungan;
    label: string;
    activeCls: string;
    badgeActiveCls: string;
    badgeIdleCls: string;
  }> = [
    {
      key: "VISIT",
      label: "Visit",
      activeCls: "bg-blue-700 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-blue-100 text-blue-800",
    },
    {
      key: "TRIAL",
      label: "Trial",
      activeCls: "bg-purple-700 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-purple-100 text-purple-800",
    },
    {
      key: "PENAWARAN",
      label: "Penawaran",
      activeCls: "bg-orange-600 text-white shadow-sm",
      badgeActiveCls: "bg-white/25 text-white",
      badgeIdleCls: "bg-orange-100 text-orange-800",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Jadwal Kunjungan</h1>
          <p className="text-xs text-slate-500">
            Tap customer untuk absen lokasi (GPS + Foto Realtime).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setErr(null);
            setModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
        >
          <Plus size={15} /> Visit Dadakan
        </button>
      </div>

      {infoSukses && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" />
          <div className="flex-1">{infoSukses}</div>
          <button
            type="button"
            onClick={() => setInfoSukses(null)}
            className="text-emerald-700"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Sub-tab pemisah 3 kategori (Visit / Trial / Penawaran) agar tidak menumpuk */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        {tabMeta.map((t) => {
          const isActive = activeKategori === t.key;
          const cnt = countByKategori[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveKategori(t.key)}
              className={cn(
                "flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition active:scale-[0.98]",
                isActive ? t.activeCls : "text-slate-600 hover:bg-slate-50"
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none",
                  isActive
                    ? t.badgeActiveCls
                    : cnt > 0
                      ? t.badgeIdleCls
                      : "bg-slate-100 text-slate-400"
                )}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {jadwalTampil.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="text-sm font-semibold text-slate-700">
            Belum ada jadwal {KATEGORI_LABEL[activeKategori]} aktif
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {activeKategori === "VISIT" ? (
              <>
                Tunggu penugasan dari kantor atau tekan tombol{" "}
                <strong>+ Visit Dadakan</strong> untuk absen kunjungan lapangan.
              </>
            ) : (
              <>
                Jadwal <strong>{KATEGORI_LABEL[activeKategori]}</strong> akan
                muncul otomatis di sini setelah ditugaskan dari kantor.
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {jadwalTampil.map((k) => {
            const menungguVerifCustomer =
              k.status === "MENUNGGU_VERIFIKASI_CUSTOMER";
            return (
              <Link
                key={k.id}
                href={`/sales/${k.id}`}
                className={cn(
                  "block rounded-2xl border bg-white p-4 shadow-2xs transition active:scale-[0.99]",
                  menungguVerifCustomer
                    ? "border-amber-300 bg-amber-50/30 hover:border-amber-400"
                    : "border-slate-200 hover:border-emerald-400"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        kategoriBadge(k.kategori)
                      )}
                    >
                      {KATEGORI_LABEL[k.kategori]}
                    </span>
                    {k.sumber === "DADAKAN" && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Dadakan
                      </span>
                    )}
                    {menungguVerifCustomer && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                        <Clock size={10} /> Menunggu Verif Super Admin
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                    <Calendar size={12} /> {k.tanggalJadwal}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold text-slate-900">
                      {k.customerNama}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin size={12} className="shrink-0 text-slate-400" />
                      <span className="truncate">
                        {k.customerWilayah}
                        {k.customerAlamat ? ` · ${k.customerAlamat}` : ""}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    size={20}
                    className={cn(
                      "shrink-0",
                      menungguVerifCustomer
                        ? "text-amber-600"
                        : "text-emerald-700"
                    )}
                  />
                </div>

                {menungguVerifCustomer && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
                    Customer baru sedang menunggu verifikasi Super Admin. Form absen akan langsung terbuka setelah disetujui.
                  </p>
                )}

                {k.nomorPenawaran && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800">
                    <FileText size={12} /> Bawa SPH: {k.nomorPenawaran}
                  </div>
                )}

                {k.kategori === "TRIAL" && k.trialItems.length > 0 && (
                  <div className="mt-2.5 rounded-lg bg-purple-50 px-2.5 py-1.5 text-[11px] font-semibold text-purple-900">
                    Bawa Trial:{" "}
                    {k.trialItems
                      .map((ti) => `${ti.namaBarang} (${ti.qty} ${ti.satuan})`)
                      .join(", ")}
                  </div>
                )}

                {k.catatanJadwal && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                    {k.catatanJadwal}
                  </p>
                )}

                {k.catatanVerifikasi && (
                  <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                    <strong>Arahan Super Admin:</strong> {k.catatanVerifikasi}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}

      {/* Modal Kunjungan Dadakan (Mobile Sheet) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tambah Kunjungan Visit Dadakan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Pilih customer terdaftar atau daftarkan customer baru (verifikasi Super Admin).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={buatDadakan} className="space-y-4">
              <div className="space-y-3">
                {tujuanList.map((row, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          Customer #{idx + 1}
                        </span>
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                          Visit
                        </span>
                      </div>
                      {tujuanList.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTujuan(idx)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-red-600"
                        >
                          <Trash2 size={13} /> Hapus
                        </button>
                      )}
                    </div>

                    {/* Switcher Customer Terdaftar vs Customer Baru */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                      <button
                        type="button"
                        onClick={() => updateTujuan(idx, { mode: "TERDAFTAR" })}
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition",
                          row.mode === "TERDAFTAR"
                            ? "bg-slate-900 text-white shadow-2xs"
                            : "text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <Users size={13} /> Customer Terdaftar
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTujuan(idx, { mode: "BARU", customerId: "" })
                        }
                        className={cn(
                          "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition",
                          row.mode === "BARU"
                            ? "bg-indigo-700 text-white shadow-2xs"
                            : "text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <UserPlus size={13} /> + Customer Baru
                      </button>
                    </div>

                    {row.mode === "TERDAFTAR" ? (
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Customer Tujuan (Master Customer) *
                        </label>
                        <SearchableSelect
                          options={customerOptions}
                          value={row.customerId}
                          onChange={(val) =>
                            updateTujuan(idx, { customerId: val })
                          }
                          placeholder="Ketik nama, kode, atau wilayah customer..."
                          emptyText="Customer tidak ditemukan. Pilih tab + Customer Baru di atas."
                          inputClassName="h-11 text-sm focus:border-emerald-600"
                        />
                      </div>
                    ) : (
                      <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
                        <p className="text-[11px] font-medium text-indigo-900">
                          <strong>Wajib isi semua data customer baru.</strong>{" "}
                          Kode customer dibuat otomatis oleh sistem &amp; menunggu verifikasi Super Admin sebelum absen.
                        </p>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Nama Customer / PT <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={row.namaBaru}
                            onChange={(e) =>
                              updateTujuan(idx, { namaBaru: e.target.value })
                            }
                            placeholder="Contoh: PT Maju Sentosa Abadi"
                            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Wilayah <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={row.wilayahBaru}
                              onChange={(e) =>
                                updateTujuan(idx, { wilayahBaru: e.target.value })
                              }
                              placeholder="Bekasi / Cikarang"
                              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-indigo-600 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              PIC Customer <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={row.picBaru}
                              onChange={(e) =>
                                updateTujuan(idx, { picBaru: e.target.value })
                              }
                              placeholder="Nama PIC / Purchasing"
                              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-indigo-600 focus:outline-none"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            No. Telepon / WA <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="tel"
                            required
                            value={row.teleponBaru}
                            onChange={(e) =>
                              updateTujuan(idx, { teleponBaru: e.target.value })
                            }
                            placeholder="08xxxxxxxxxx"
                            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Alamat Lengkap <span className="text-red-500">*</span>
                          </label>
                          <textarea
                            required
                            rows={2}
                            value={row.alamatBaru}
                            onChange={(e) =>
                              updateTujuan(idx, { alamatBaru: e.target.value })
                            }
                            placeholder="Alamat lengkap lokasi pabrik / gudang / toko customer..."
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Catatan Singkat (opsional)
                      </label>
                      <input
                        type="text"
                        value={row.catatanJadwal}
                        onChange={(e) =>
                          updateTujuan(idx, { catatanJadwal: e.target.value })
                        }
                        placeholder="Contoh: Follow up order / perkenalan produk..."
                        className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addTujuan}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-500 bg-emerald-50/60 text-xs font-bold text-emerald-800 active:scale-[0.99]"
              >
                <Plus size={14} /> Tambah Customer Lain ({tujuanList.length} tujuan)
              </button>

              {err && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {err}
                </p>
              )}

              <button
                type="submit"
                disabled={pending}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-emerald-700 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-60"
              >
                {pending
                  ? "Menyimpan..."
                  : adaCustomerBaru
                    ? "Ajukan Customer Baru ke Super Admin →"
                    : tujuanList.length > 1
                      ? `Simpan ${tujuanList.length} Kunjungan ke Daftar →`
                      : "Lanjut ke Absen Lokasi →"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
