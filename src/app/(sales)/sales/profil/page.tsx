import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { verifyActiveSession } from "@/lib/auth-guard";
import { statusDokumen } from "@/lib/utils/alerts";
import { formatDateInputWIB } from "@/lib/utils/date";
import { Badge } from "@/components/ui/badge";
import { SalesProfilActions } from "@/modules/kunjungan-sales/components/sales-profil-client";

export const dynamic = "force-dynamic";

export default async function SalesProfilPage() {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      salesProfile: {
        include: { sims: { orderBy: { masaBerlakuSim: "asc" } } },
      },
    },
  });

  if (!user) redirect("/login");

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-slate-900">Profil Sales</h1>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div>
          <div className="text-base font-bold text-slate-900">{user.nama}</div>
          <div className="text-xs text-slate-500">
            @{user.username} · {user.telepon ?? "Tanpa telepon"}
          </div>
          <span className="mt-1.5 inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            Sales Lapangan (Lintas Cabang)
          </span>
        </div>

        {user.salesProfile?.alamat && (
          <div className="border-t border-slate-100 pt-2.5 text-xs text-slate-600">
            <div className="font-semibold text-slate-700">Alamat</div>
            <div>{user.salesProfile.alamat}</div>
          </div>
        )}

        <div className="border-t border-slate-100 pt-2.5">
          <div className="mb-1.5 text-xs font-semibold text-slate-700">
            Data SIM
          </div>
          {(user.salesProfile?.sims ?? []).length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada data SIM terdaftar.</p>
          ) : (
            <div className="space-y-1.5">
              {user.salesProfile!.sims.map((s) => {
                const alert = statusDokumen(s.masaBerlakuSim);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-semibold text-slate-800">
                        SIM {s.jenisSim.replace("_", " ")} · {s.noSim}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Berlaku s/d {formatDateInputWIB(s.masaBerlakuSim)}
                      </div>
                    </div>
                    <Badge level={alert.level}>{alert.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <SalesProfilActions />
    </div>
  );
}
