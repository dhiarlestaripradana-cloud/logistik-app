import { notFound, redirect } from "next/navigation";
import { assertCabangAccess, requirePagePermission } from "@/lib/auth-guard";
import { getCabangAktifOptions } from "@/modules/cabang/queries";
import { getFormOptions, getPerjalananDetail } from "@/modules/perjalanan/queries";
import { PerjalananForm } from "@/modules/perjalanan/components/perjalanan-form";

export const dynamic = "force-dynamic";

export default async function EditPerjalananPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("perjalanan");
  const { id } = await params;
  const detail = await getPerjalananDetail(id);

  if (!detail) notFound();
  try {
    assertCabangAccess(ctx, detail.cabangId);
  } catch {
    notFound();
  }

  if (detail.status !== "DRAFT" && detail.status !== "DITUGASKAN") {
    redirect(`/perjalanan/${id}`);
  }

  const [options, cabangs] = await Promise.all([
    getFormOptions({
      kendaraanId: detail.kendaraanId,
      driverId: detail.driverId,
    }),
    ctx.cabangId === null ? getCabangAktifOptions() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">
        Edit {detail.status === "DRAFT" ? "Draft" : "Surat Jalan"} — <span className="font-mono">{detail.nomorSj}</span>
      </h1>
      <p className="text-sm text-slate-500">
        Perubahan diizinkan sebelum driver memulai perjalanan. Validasi kelayakan
        armada &amp; driver dijalankan ulang saat diterbitkan.
      </p>
      <div className="pt-4">
        <PerjalananForm
          options={options}
          initial={detail}
          cabangs={cabangs}
          lockedCabangNama={ctx.cabangNama}
        />
      </div>
    </div>
  );
}
