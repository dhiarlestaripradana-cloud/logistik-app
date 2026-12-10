"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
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

function VerifikasiCustomerCard({ item }: { item: PendingCustomerDTO }) {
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
      router.refresh();
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/70 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
            <UserPlus size={12} /> Customer Baru dari Sales
          </span>
          {item.kunjunganNomor && (
            <span className="font-mono text-xs font-semibold text-indigo-900">
              {item.kunjunganNomor}
            </span>
          )}
          <span className="text-xs text-slate-600">
            Diajukan oleh <b>{item.pengajuNama}</b> · {item.createdAtLabel}
          </span>
        </div>
        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          Menunggu Verifikasi Super Admin
        </span>
      </div>

      <div className="space-y-4 p-5">
        {item.duplikatMirip.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
            <div>
              <b>Peringatan Kemungkinan Duplikat:</b> Ditemukan customer dengan nama mirip di Master Customer:{" "}
              <b>{item.duplikatMirip.join(", ")}</b>. Pastikan bukan data ganda sebelum menyetujui.
            </div>
          </div>
        )}

        {item.kunjunganCatatan && (
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <b>Catatan Kunjungan Sales:</b> {item.kunjunganCatatan}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor={`kode-${item.id}`}>Kode Customer (Auto)</Label>
            <Input
              id={`kode-${item.id}`}
              value={kodeCustomer}
              onChange={(e) => setKodeCustomer(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
          </div>
          <div className="lg:col-span-2">
            <Label htmlFor={`nama-${item.id}`}>Nama Customer / PT *</Label>
            <Input
              id={`nama-${item.id}`}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`wilayah-${item.id}`}>Wilayah *</Label>
            <Input
              id={`wilayah-${item.id}`}
              value={wilayah}
              onChange={(e) => setWilayah(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`pic-${item.id}`}>PIC Customer *</Label>
            <Input
              id={`pic-${item.id}`}
              value={pic}
              onChange={(e) => setPic(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`telp-${item.id}`}>Telepon / WA *</Label>
            <Input
              id={`telp-${item.id}`}
              value={telepon}
              onChange={(e) => setTelepon(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`satpam-${item.id}`}>Default Uang Satpam (Rp)</Label>
            <Input
              id={`satpam-${item.id}`}
              type="number"
              min={0}
              step="any"
              value={defaultUangSatpam}
              onChange={(e) => setDefaultUangSatpam(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`gudang-${item.id}`}>Default Uang Gudang (Rp)</Label>
            <Input
              id={`gudang-${item.id}`}
              type="number"
              min={0}
              step="any"
              value={defaultUangGudang}
              onChange={(e) => setDefaultUangGudang(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label htmlFor={`alamat-${item.id}`}>Alamat Lengkap *</Label>
          <Textarea
            id={`alamat-${item.id}`}
            rows={2}
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <Label htmlFor={`catatan-${item.id}`}>
              Catatan Verifikasi (wajib diisi jika menolak)
            </Label>
            <Input
              id={`catatan-${item.id}`}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: OK data valid, silakan absen — atau Tolak, customer sudah terdaftar..."
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => proses("TOLAK")}
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              <XCircle size={15} /> Tolak
            </Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() => proses("SETUJUI")}
              className="bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <CheckCircle2 size={15} />
              {pending ? "Memproses..." : "Setujui (OK) & Buka Absen"}
            </Button>
          </div>
        </div>

        {err && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}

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
      <div className="space-y-3">
        {items.map((item) => (
          <VerifikasiCustomerCard key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
