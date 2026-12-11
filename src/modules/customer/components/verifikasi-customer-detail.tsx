"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PendingCustomerDTO } from "@/modules/customer/queries";
import { verifikasiCustomerBaruSales } from "@/modules/kunjungan-sales/actions";

export function VerifikasiCustomerDetail({
  item,
}: {
  item: PendingCustomerDTO;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [kodeCustomer, setKodeCustomer] = useState(item.kodeCustomer);
  const [nama, setNama] = useState(item.nama);
  const [wilayah, setWilayah] = useState(item.wilayah);
  const [pic, setPic] = useState(item.pic);
  const [telepon, setTelepon] = useState(item.telepon);
  const [alamat, setAlamat] = useState(item.alamat);
  const [defaultUangSatpam, setDefaultUangSatpam] = useState(
    String(item.defaultUangSatpam ?? 0)
  );
  const [defaultUangGudang, setDefaultUangGudang] = useState(
    String(item.defaultUangGudang ?? 0)
  );
  const [catatan, setCatatan] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const proses = (keputusan: "SETUJUI" | "TOLAK") => {
    setErr(null);
    if (keputusan === "TOLAK" && catatan.trim().length < 3) {
      setErr("Alasan penolakan wajib diisi (minimal 3 karakter).");
      return;
    }

    startTransition(async () => {
      const res = await verifikasiCustomerBaruSales({
        customerId: item.id,
        keputusan,
        kodeCustomer: kodeCustomer.trim().toUpperCase(),
        nama: nama.trim(),
        wilayah: wilayah.trim(),
        pic: pic.trim(),
        telepon: telepon.trim(),
        alamat: alamat.trim(),
        defaultUangSatpam: Number(defaultUangSatpam) || 0,
        defaultUangGudang: Number(defaultUangGudang) || 0,
        catatanVerifikasi: catatan.trim() || undefined,
      });
      if (!res.success) {
        setErr(res.error ?? "Gagal memproses verifikasi customer baru.");
        return;
      }
      router.push("/kunjungan-sales?tab=verifikasi");
      router.refresh();
    });
  };

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header Atas */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href="/kunjungan-sales?tab=verifikasi"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={14} /> Kembali ke Antrian Verifikasi Sales
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Verifikasi Customer Baru
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
              <UserPlus size={12} /> Pengajuan Sales
            </span>
            {item.kunjunganNomor && (
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                {item.kunjunganNomor}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Diajukan oleh <b>{item.pengajuNama}</b> pada {item.createdAtLabel}.
            Jika disetujui, customer langsung aktif di Master Customer &amp; absen kunjungan sales otomatis terbuka.
          </p>
        </div>
      </div>

      {/* Peringatan Duplikat */}
      {item.duplikatMirip.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div>
            <b>Peringatan Kemungkinan Duplikat:</b> Ditemukan customer dengan nama mirip di Master Customer:{" "}
            <b>{item.duplikatMirip.join(", ")}</b>. Pastikan bukan data ganda sebelum menyetujui.
          </div>
        </div>
      )}

      {item.kunjunganCatatan && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          <b>Catatan Kunjungan Sales:</b> {item.kunjunganCatatan}
        </div>
      )}

      {/* Form Full Page Data Customer */}
      <section className="space-y-5 rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
          Data Customer Baru (Dapat Dirapikan Sebelum Disetujui)
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="vc-kode">Kode Customer (Auto-generate)</Label>
            <Input
              id="vc-kode"
              value={kodeCustomer}
              onChange={(e) => setKodeCustomer(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
          </div>
          <div className="lg:col-span-2">
            <Label htmlFor="vc-nama">Nama Customer / PT *</Label>
            <Input
              id="vc-nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="vc-wilayah">Wilayah *</Label>
            <Input
              id="vc-wilayah"
              value={wilayah}
              onChange={(e) => setWilayah(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="vc-pic">PIC Customer *</Label>
            <Input
              id="vc-pic"
              value={pic}
              onChange={(e) => setPic(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="vc-telp">Telepon / WA *</Label>
            <Input
              id="vc-telp"
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="vc-sales">Sales Penanggung Jawab</Label>
            <Input
              id="vc-sales"
              value={item.sales}
              readOnly
              className="cursor-not-allowed bg-slate-100 text-slate-600"
            />
          </div>
          <div>
            <Label htmlFor="vc-satpam">Default Uang Satpam (Rp)</Label>
            <Input
              id="vc-satpam"
              type="number"
              min={0}
              step="any"
              value={defaultUangSatpam}
              onChange={(e) => setDefaultUangSatpam(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="vc-gudang">Default Uang Gudang (Rp)</Label>
            <Input
              id="vc-gudang"
              type="number"
              min={0}
              step="any"
              value={defaultUangGudang}
              onChange={(e) => setDefaultUangGudang(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="vc-alamat">Alamat Lengkap *</Label>
          <Textarea
            id="vc-alamat"
            rows={3}
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
          />
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <div>
            <Label htmlFor="vc-catatan">
              Catatan Verifikasi (wajib diisi minimal 3 karakter jika menolak)
            </Label>
            <Input
              id="vc-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: OK data valid, silakan absen — atau Tolak, customer sudah terdaftar dengan nama lain..."
            />
          </div>

          {err && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {err}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => proses("TOLAK")}
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              <XCircle size={15} /> Tolak Pengajuan
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => proses("SETUJUI")}
              className="bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <CheckCircle2 size={15} />
              {pending ? "Memproses..." : "Setujui (OK) & Buka Absen Sales"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
