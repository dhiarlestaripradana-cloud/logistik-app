import Link from "next/link";
import { Camera, ChevronRight, History } from "lucide-react";
import { getRiwayatTugas } from "@/modules/laporan/queries";
import { Badge, type BadgeLevel } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

const BADGE: Record<string, { level: BadgeLevel; label: string }> = {
  MENUNGGU_VERIFIKASI: { level: "KUNING", label: "Menunggu Verifikasi" },
  SELESAI: { level: "HIJAU", label: "Selesai" },
  DIBATALKAN: { level: "MERAH", label: "Dibatalkan" },
};

export default async function RiwayatPage() {
  // Query men-scope driverId dari session — hanya riwayat milik sendiri.
  const riwayat = await getRiwayatTugas();

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-base font-semibold text-slate-900">
          Riwayat Tugas <span className="font-normal text-slate-400">(20 terakhir)</span>
        </h1>
        <p className="text-xs text-slate-500">
          Tap kartu riwayat untuk melihat detail perjalanan, rincian biaya, &amp; foto bukti.
        </p>
      </div>

      {riwayat.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <History size={40} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm text-slate-400">Belum ada riwayat tugas.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {riwayat.map((r) => {
            const b = BADGE[r.status] ?? { level: "ABU" as const, label: r.status };
            return (
              <li key={r.id}>
                <Link
                  href={`/riwayat/${r.id}`}
                  className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs transition active:scale-[0.99] hover:border-blue-400"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      {r.nomorSj}
                    </span>
                    <Badge level={b.level}>{b.label}</Badge>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">
                        {r.tanggalBerangkat} · 🚚 {r.kendaraan} · {r.jumlahDrop} drop
                      </div>
                      {r.totalBiaya !== null && (
                        <div className="mt-1 text-xs text-slate-600">
                          Total laporan biaya:{" "}
                          <span className="font-semibold text-slate-900">
                            {formatRupiah(r.totalBiaya)}
                          </span>
                        </div>
                      )}
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-blue-600" />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={
                        r.metodeUangJalan === "REKENING"
                          ? "rounded-lg bg-blue-50 px-2 py-0.5 font-semibold text-blue-700"
                          : "rounded-lg bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700"
                      }
                    >
                      {r.metodeUangJalan === "REKENING" ? "Transfer" : "Tunai"}
                    </span>
                    {r.jumlahFoto > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        <Camera size={11} className="text-blue-600" />
                        {r.jumlahFoto} Foto
                      </span>
                    )}
                    <span className="ml-auto text-[10px] font-semibold text-blue-600">
                      Lihat detail →
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
