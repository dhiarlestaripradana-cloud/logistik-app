import { requirePagePermission } from "@/lib/auth-guard";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import { getFormOptions } from "@/modules/perjalanan/queries";
import { PerjalananForm } from "@/modules/perjalanan/components/perjalanan-form";

export const dynamic = "force-dynamic";

export default async function BuatPerjalananPage() {
  const ctx = await requirePagePermission("perjalanan");
  const [options, cabangs] = await Promise.all([
    getFormOptions(),
    ctx.cabangId === null ? getCabangAktifOptions() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">
        Buat Surat Jalan{ctx.cabangNama ? ` — Cabang ${ctx.cabangNama}` : ""}
      </h1>
      <p className="text-sm text-slate-500">
        Pilih armada &amp; driver, susun tujuan multi-drop (tarif satpam/gudang
        terisi otomatis dari master customer — tetap bisa diubah per trip),
        lalu simpan sebagai draft atau langsung terbitkan.
      </p>
      <div className="pt-4">
        <PerjalananForm
          options={options}
          cabangs={cabangs}
          lockedCabangNama={ctx.cabangNama}
        />
      </div>
    </div>
  );
}
