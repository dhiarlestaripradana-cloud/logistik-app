"use client";

import { useActionState, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/date";
import type { ActionState } from "@/lib/action-state";
import { saveDraftSuratJalan, terbitkanSuratJalanBaru } from "../actions";
import { CustomerCombobox } from "./customer-combobox";
import type { FormOptions, PerjalananDetailDTO } from "../queries";
import type { CabangOption } from "@/modules/cabang/queries";

type TujuanRow = {
  customerId: string;
  supplierId: string;
  uangSatpam: string;
  uangGudang: string;
};

const parseNominalInput = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

const sanitizeNominalText = (v: string) => v.replace(/[^0-9]/g, "");

export function PerjalananForm({
  options,
  initial,
  cabangs,
  lockedCabangNama,
}: {
  options: FormOptions;
  initial?: PerjalananDetailDTO | null;
  cabangs?: CabangOption[];
  lockedCabangNama?: string | null;
}) {
  // PERBAIKAN BUG "Intent tidak dikenal" (React 19): dua Server Action
  // terpisah — tidak lagi bergantung pada serialisasi name/value tombol submit.
  const [stateDraft, draftAction, pendingDraft] = useActionState<ActionState, FormData>(
    saveDraftSuratJalan,
    null
  );
  const [stateTerbit, terbitAction, pendingTerbit] = useActionState<ActionState, FormData>(
    terbitkanSuratJalanBaru,
    null
  );
  const pending = pendingDraft || pendingTerbit;
  const errorMsg = stateTerbit?.error ?? stateDraft?.error;

  const [kendaraanId, setKendaraanId] = useState(initial?.kendaraanId ?? "");
  const [kmAwal, setKmAwal] = useState<number>(initial?.kmAwal ?? 0);
  const [tujuan, setTujuan] = useState<TujuanRow[]>(
    initial?.tujuan.map((t) => ({
      customerId: t.customerId ?? "",
      supplierId: t.supplierId ?? "",
      uangSatpam: String(t.uangSatpam ?? 0),
      uangGudang: String(t.uangGudang ?? 0),
    })) ?? [{ customerId: "", supplierId: "", uangSatpam: "0", uangGudang: "0" }]
  );

  const armada = useMemo(
    () => options.kendaraan.find((k) => k.id === kendaraanId),
    [options.kendaraan, kendaraanId]
  );
  const isMotor = armada?.jenisKendaraan === "SEPEDA_MOTOR";
  const customerById = useMemo(
    () => new Map(options.customers.map((c) => [c.id, c])),
    [options.customers]
  );
  const supplierById = useMemo(
    () => new Map(options.suppliers.map((s) => [s.id, s])),
    [options.suppliers]
  );

  // AUTO-FILL TARIF DINAMIS (Blueprint 2.2 + spec Sprint 2):
  // - Pilih Customer → satpam/gudang terisi dari master (atau Rp 0 bila Sepeda Motor), tetap editable.
  // - Pilih Supplier → satpam/gudang default Rp 0, tetap editable manual.
  const pilihCustomer = (i: number, customerId: string) => {
    const c = customerById.get(customerId);
    setTujuan((rows) =>
      rows.map((r, idx) =>
        idx === i
          ? {
              customerId,
              supplierId: "",
              uangSatpam: String(isMotor ? 0 : (c?.defaultUangSatpam ?? 0)),
              uangGudang: String(isMotor ? 0 : (c?.defaultUangGudang ?? 0)),
            }
          : r
      )
    );
  };

  const pilihSupplier = (i: number, supplierId: string) => {
    setTujuan((rows) =>
      rows.map((r, idx) =>
        idx === i
          ? {
              customerId: "",
              supplierId,
              uangSatpam: "0",
              uangGudang: "0",
            }
          : r
      )
    );
  };

  const ubahNominal = (i: number, patch: Partial<TujuanRow>) =>
    setTujuan((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const tambahBaris = () =>
    setTujuan((rows) => [
      ...rows,
      { customerId: "", supplierId: "", uangSatpam: "0", uangGudang: "0" },
    ]);
  const hapusBaris = (i: number) =>
    setTujuan((rows) => (rows.length > 1 ? rows.filter((_, idx) => idx !== i) : rows));
  const geser = (i: number, arah: -1 | 1) =>
    setTujuan((rows) => {
      const j = i + arah;
      if (j < 0 || j >= rows.length) return rows;
      const copy = [...rows];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  const pilihArmada = (id: string) => {
    const prevIsMotor = armada?.jenisKendaraan === "SEPEDA_MOTOR";
    setKendaraanId(id);
    const k = options.kendaraan.find((x) => x.id === id);
    const nextIsMotor = k?.jenisKendaraan === "SEPEDA_MOTOR";
    // Prefill KM awal dari odometer master (Blueprint 2.2) — tetap editable.
    if (k) setKmAwal(k.odometerSaatIni);

    // Jika ganti ke Sepeda Motor → otomatis nolkan Uang Satpam & Gudang (tetap editable).
    // Jika ganti balik dari Sepeda Motor ke Mobil/Truk → kembalikan tarif default Master Customer.
    if (nextIsMotor && !prevIsMotor) {
      setTujuan((rows) =>
        rows.map((r) => ({ ...r, uangSatpam: "0", uangGudang: "0" }))
      );
    } else if (!nextIsMotor && prevIsMotor) {
      setTujuan((rows) =>
        rows.map((r) => {
          if (!r.customerId) return r;
          const c = customerById.get(r.customerId);
          return c
            ? {
                ...r,
                uangSatpam: String(c.defaultUangSatpam),
                uangGudang: String(c.defaultUangGudang),
              }
            : r;
        })
      );
    }
  };

  const tujuanPayload = useMemo(
    () =>
      tujuan.map((t) => ({
        customerId: t.customerId,
        supplierId: t.supplierId,
        uangSatpam: parseNominalInput(t.uangSatpam),
        uangGudang: parseNominalInput(t.uangGudang),
      })),
    [tujuan]
  );

  const totalKomitmen = tujuanPayload.reduce(
    (s, t) => s + t.uangSatpam + t.uangGudang,
    0
  );

  return (
    <form
      action={draftAction}
      onKeyDown={(e) => {
        // Cegah Enter men-submit form tanpa tombol aksi (submitter kosong).
        const tag = (e.target as HTMLElement).tagName;
        if (e.key === "Enter" && tag !== "TEXTAREA" && tag !== "BUTTON") {
          e.preventDefault();
        }
      }}
      className="max-w-4xl space-y-6"
    >
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <input type="hidden" name="tujuan" value={JSON.stringify(tujuanPayload)} />

      {/* ── Armada & Driver ── */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
            Armada &amp; Driver
          </h2>
          {lockedCabangNama && (
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              Cabang {lockedCabangNama}
            </span>
          )}
        </div>
        {!lockedCabangNama && cabangs && cabangs.length > 0 && (
          <div className="mb-4 max-w-xs">
            <Label htmlFor="cabangId">Cabang Operasional *</Label>
            <Select
              id="cabangId"
              name="cabangId"
              defaultValue={initial?.cabangId ?? cabangs[0]?.id ?? ""}
              required
            >
              {cabangs.map((c) => (
                <option key={c.id} value={c.id}>
                  Cabang {c.nama} ({c.kode})
                </option>
              ))}
            </Select>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <Label htmlFor="kendaraanId">Armada *</Label>
            <Select
              id="kendaraanId"
              name="kendaraanId"
              value={kendaraanId}
              onChange={(e) => pilihArmada(e.target.value)}
              required
            >
              <option value="">— Pilih armada —</option>
              {options.kendaraan.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                  {k.status === "PERLU_SERVIS" ? " ⚠ PERLU SERVIS" : ""}
                </option>
              ))}
            </Select>
            {armada && (
              <p className="mt-1 text-xs text-slate-500">
                Odometer: {armada.odometerSaatIni.toLocaleString("id-ID")} KM ·
                Sisa jarak ke servis: {armada.sisaKmServis.toLocaleString("id-ID")} KM
              </p>
            )}
            {isMotor && (
              <p className="mt-1.5 rounded-md bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700">
                Armada <b>Sepeda Motor</b>: Uang Satpam &amp; Uang Gudang otomatis Rp 0
                (tetap bisa diubah manual jika perlu).
              </p>
            )}
          </div>
          <div className="min-w-0">
            <Label htmlFor="driverId">Driver (bebas tugas) *</Label>
            <Select id="driverId" name="driverId" defaultValue={initial?.driverId ?? ""} required>
              <option value="">— Pilih driver —</option>
              {options.drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama} ({d.username})
                </option>
              ))}
            </Select>
            <p className="mt-1 text-xs text-slate-400">
              Driver dengan tugas DITUGASKAN/BERJALAN tidak muncul di daftar.
            </p>
          </div>
          <div className="min-w-0">
            <Label htmlFor="tanggalBerangkat">Tanggal Berangkat *</Label>
            <Input
              id="tanggalBerangkat"
              name="tanggalBerangkat"
              type="date"
              defaultValue={initial?.tanggalBerangkatInput ?? ""}
              required
            />
          </div>
          <div className="min-w-0">
            <Label htmlFor="kmAwal">KM Awal (otomatis dari odometer)</Label>
            <Input
              id="kmAwal"
              type="text"
              readOnly
              tabIndex={-1}
              value={
                kendaraanId
                  ? `${kmAwal.toLocaleString("id-ID")} KM`
                  : "— pilih armada dahulu —"
              }
              className="cursor-not-allowed bg-slate-100 text-slate-600"
            />
            <p className="mt-1 text-xs text-slate-400">
              Terkunci — server men-snapshot odometer master saat disimpan/terbit
              (tidak bisa diketik manual, anti-typo kilometer).
            </p>
          </div>
        </div>

        {/* Soft-block Blueprint 3: armada PERLU_SERVIS butuh override sadar */}
        {armada?.status === "PERLU_SERVIS" && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
            <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-800">
              <p className="font-semibold">
                Armada ini berstatus PERLU SERVIS (sisa {armada.sisaKmServis.toLocaleString("id-ID")} KM).
              </p>
              <label className="mt-2 flex items-center gap-2">
                <input type="checkbox" name="overrideServis" value="1" className="h-4 w-4" suppressHydrationWarning />
                Saya paham risikonya — tetap tugaskan armada ini <b>khusus rute dekat</b>.
              </label>
            </div>
          </div>
        )}
      </section>

      {/* ── Multi-Drop Repeater ── */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
              Tujuan Pengiriman (Multi-Drop) — urutan = urutan kirim
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Dapat memilih dari <b>Master Customer</b> maupun <b>Master Supplier</b> dalam satu Surat Jalan.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={tambahBaris}>
            <Plus size={14} /> Tambah Tujuan
          </Button>
        </div>

        <div className="space-y-3">
          {tujuan.map((row, i) => {
            const c = row.customerId ? customerById.get(row.customerId) : undefined;
            const s = row.supplierId ? supplierById.get(row.supplierId) : undefined;
            return (
              <div key={i} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[28px_minmax(0,1fr)_128px_128px_82px] sm:items-end sm:gap-2.5">
                  {/* Nomor Urut + Aksi Mobile */}
                  <div className="flex items-center justify-between sm:block sm:pb-2.5 sm:text-center">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-200/80 text-xs font-bold text-slate-700 sm:h-auto sm:w-auto sm:bg-transparent sm:text-sm sm:text-slate-500">
                      {i + 1}
                    </span>
                    <div className="flex items-center gap-1 sm:hidden">
                      <button
                        type="button"
                        onClick={() => geser(i, -1)}
                        disabled={i === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        title="Naikkan urutan"
                        aria-label="Naik"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => geser(i, 1)}
                        disabled={i === tujuan.length - 1}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                        title="Turunkan urutan"
                        aria-label="Turun"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => hapusBaris(i)}
                        disabled={tujuan.length === 1}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        title="Hapus tujuan"
                        aria-label="Hapus"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Tujuan (Customer / Supplier) — min-w-0 mencegah melar keluar kartu */}
                  <div className="min-w-0">
                    <Label htmlFor={`cust-${i}`}>Tujuan (Customer / Supplier) *</Label>
                    <CustomerCombobox
                      inputId={`cust-${i}`}
                      customers={options.customers}
                      suppliers={options.suppliers}
                      value={row.customerId}
                      supplierValue={row.supplierId}
                      onSelect={(id) => pilihCustomer(i, id)}
                      onSelectSupplier={(id) => pilihSupplier(i, id)}
                      placeholder="Cari & pilih Customer atau Supplier..."
                    />
                  </div>

                  {/* Uang Satpam & Uang Gudang */}
                  <div className="grid grid-cols-2 gap-2 sm:contents">
                    <div className="min-w-0">
                      <Label htmlFor={`satpam-${i}`}>Uang Satpam</Label>
                      <Input
                        id={`satpam-${i}`}
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={row.uangSatpam}
                        onChange={(e) =>
                          ubahNominal(i, {
                            uangSatpam: sanitizeNominalText(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <Label htmlFor={`gudang-${i}`}>Uang Gudang</Label>
                      <Input
                        id={`gudang-${i}`}
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={row.uangGudang}
                        onChange={(e) =>
                          ubahNominal(i, {
                            uangGudang: sanitizeNominalText(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  {/* Aksi Desktop */}
                  <div className="hidden items-center justify-end gap-0.5 sm:flex">
                    <button
                      type="button"
                      onClick={() => geser(i, -1)}
                      disabled={i === 0}
                      className="flex h-10 w-[26px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30"
                      title="Naikkan urutan"
                      aria-label="Naik"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => geser(i, 1)}
                      disabled={i === tujuan.length - 1}
                      className="flex h-10 w-[26px] items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 disabled:opacity-30"
                      title="Turunkan urutan"
                      aria-label="Turun"
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => hapusBaris(i)}
                      disabled={tujuan.length === 1}
                      className="flex h-10 w-[26px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      title="Hapus tujuan"
                      aria-label="Hapus"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {c && (
                  <p className="mt-2 break-words text-xs text-slate-500 sm:pl-9">
                    📍 {c.alamat} · Tarif default: satpam {formatRupiah(c.defaultUangSatpam)},
                    gudang {formatRupiah(c.defaultUangGudang)}{" "}
                    <span className="text-slate-400">(boleh diubah utk trip ini)</span>
                  </p>
                )}
                {s && (
                  <p className="mt-2 break-words text-xs text-emerald-700 sm:pl-9">
                    🏭 <b>Master Supplier</b> · {s.alamat?.trim() || "Alamat belum diisi"}
                    {s.pic ? ` · PIC: ${s.pic}` : ""}
                    {s.kontak ? ` (${s.kontak})` : ""}{" "}
                    <span className="text-slate-400">
                      · Default satpam &amp; gudang Rp 0 (boleh diisi manual bila ada)
                    </span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Kasbon & Ringkasan ── */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Uang Jalan (Kasbon) &amp; Ringkasan
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3 min-w-0">
            <div>
              <Label htmlFor="uangJalan">Uang Jalan Dibawa Driver (Rp)</Label>
              <Input
                id="uangJalan"
                name="uangJalan"
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                defaultValue={initial?.uangJalan ?? 0}
                placeholder="0 — kosongkan bila driver tidak minta kasbon"
              />
              <p className="mt-1 text-xs text-slate-400">
                Boleh 0. Uang drop (satpam + gudang) tetap dihitung terpisah dan
                tetap masuk Dana Pending.
              </p>
            </div>
            <div>
              <Label htmlFor="metodeUangJalan">Metode Pemberian Uang ke Driver *</Label>
              <Select
                id="metodeUangJalan"
                name="metodeUangJalan"
                defaultValue={initial?.metodeUangJalan ?? "TUNAI"}
                required
              >
                <option value="TUNAI">Tunai (Dompet Tunai)</option>
                <option value="REKENING">Transfer (Dompet Rekening)</option>
              </Select>
              <p className="mt-1 text-xs text-slate-400">
                Menentukan dompet (Tunai / Rekening) yang dipotong saat verifikasi settlement.
              </p>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Titik drop</span>
              <span className="font-medium">
                {tujuan.filter((t) => t.customerId || t.supplierId).length}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-slate-500">Komitmen satpam + gudang</span>
              <span className="font-medium">{formatRupiah(totalKomitmen)}</span>
            </div>
          </div>
        </div>
        <div className="mt-4">
          <Label htmlFor="catatan">Catatan (opsional)</Label>
          <Textarea
            id="catatan"
            name="catatan"
            defaultValue={initial?.catatan ?? ""}
            placeholder="cth: Muatan mudah pecah — prioritaskan drop 1 sebelum jam 10."
          />
        </div>
      </section>

      {errorMsg && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {/* Submit default form = draft */}
        <Button type="submit" variant="outline" disabled={pending}>
          {pendingDraft ? "Menyimpan..." : "Simpan sebagai Draft"}
        </Button>
        {/* formAction override = terbitkan (React 19-proof, tanpa name/value) */}
        <Button type="submit" formAction={terbitAction} disabled={pending}>
          {pendingTerbit ? "Memproses..." : "Terbitkan & Tugaskan Driver"}
        </Button>
      </div>
    </form>
  );
}
