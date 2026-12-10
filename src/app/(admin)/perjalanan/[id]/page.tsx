import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Printer, ExternalLink } from "lucide-react";
import { assertCabangAccess, requirePagePermission } from "@/lib/auth-guard";
import { getPerjalananDetail } from "@/modules/perjalanan/queries";
import { STATUS_TRIP_BADGE } from "@/modules/perjalanan/components/perjalanan-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/utils/date";

export const dynamic = "force-dynamic";

export default async function DetailPerjalananPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requirePagePermission("perjalanan");
  const { id } = await params;
  const d = await getPerjalananDetail(id);
  if (!d) notFound();
  try {
    assertCabangAccess(ctx, d.cabangId);
  } catch {
    notFound();
  }

  const badge = STATUS_TRIP_BADGE[d.status] ?? { level: "ABU" as const, label: d.status };

  const info: Array<[string, string]> = [
    ["Cabang", d.cabangNama],
    ["Tanggal Berangkat", d.tanggalBerangkatLabel],
    ["Armada", d.kendaraanLabel],
    ["Driver", d.driverNama],
    ["KM Awal", `${d.kmAwal.toLocaleString("id-ID")} KM`],
    ["KM Akhir", d.kmAkhir ? `${d.kmAkhir.toLocaleString("id-ID")} KM` : "— (menunggu laporan driver)"],
    ["Uang Jalan (Kasbon)", formatRupiah(d.uangJalan)],
    [
      "Metode Pemberian Dana",
      d.metodeUangJalan === "REKENING"
        ? "Transfer (Dompet Rekening)"
        : "Tunai (Dompet Tunai)",
    ],
    ["Komitmen Satpam+Gudang", formatRupiah(d.totalKomitmen)],
    ["Dibuat oleh", d.dibuatOlehNama],
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            <span className="font-mono">{d.nomorSj}</span>
          </h1>
          <div className="mt-2">
            <Badge level={badge.level}>{badge.label}</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          {/* DRAFT atau DITUGASKAN bisa edit */}
          {(d.status === "DRAFT" || d.status === "DITUGASKAN") && (
            <Link href={`/perjalanan/${d.id}/edit`}>
              <Button variant="outline">
                <Pencil size={15} /> Edit
              </Button>
            </Link>
          )}
          <a href={`/api/pdf/surat-jalan/${d.id}`} target="_blank" rel="noreferrer">
            <Button>
              <Printer size={15} /> Cetak PDF Surat Jalan
            </Button>
          </a>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Informasi Perjalanan
        </h2>
        <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {info.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 text-sm">
              <dt className="text-slate-500">{k}</dt>
              <dd className="text-right font-medium text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
        {d.catatan && (
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
            <span className="font-semibold">Catatan:</span> {d.catatan}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Tujuan Pengiriman ({d.tujuan.length} titik)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Urut</th>
                <th className="px-3 py-2">Tujuan</th>
                <th className="px-3 py-2">Alamat</th>
                <th className="px-3 py-2 text-right">Uang Satpam</th>
                <th className="px-3 py-2 text-right">Uang Gudang</th>
                <th className="px-3 py-2">Status Drop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {d.tujuan.map((t) => (
                <tr key={t.id}>
                  <td className="px-3 py-2.5 text-center font-semibold">{t.urutan}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 font-medium">
                      {t.tipeTujuan === "SUPPLIER" && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                          SUPPLIER
                        </span>
                      )}
                      <span>{t.namaCustomer}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {t.kodeCustomer} · {t.wilayah}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs">{t.alamat}</td>
                  <td className="px-3 py-2.5 text-right">{formatRupiah(t.uangSatpam)}</td>
                  <td className="px-3 py-2.5 text-right">{formatRupiah(t.uangGudang)}</td>
                  <td className="px-3 py-2.5">
                    <Badge
                      level={
                        t.statusDrop === "TERKIRIM"
                          ? "HIJAU"
                          : t.statusDrop === "GAGAL"
                            ? "MERAH"
                            : "ABU"
                      }
                    >
                      {t.statusDrop}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 👇 INI TAMBAHAN BARU: Kotak Arsip Foto Bukti */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Arsip Foto Bukti (Realisasi Laporan)
        </h2>
        
        {/* Kalau belum ada foto (masih jalan/draft) atau driver gak upload foto */}
        {!d.bukti || d.bukti.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-400">
            Tidak ada foto bukti yang dilampirkan untuk Surat Jalan ini.
          </p>
        ) : (
          /* Kalau ada foto, tampilin grid galeri */
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {d.bukti.map((b) => (
              <a
                key={b.id}
                href={b.url}
                target="_blank"
                rel="noreferrer"
                className="group relative block overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition-all hover:border-blue-400 hover:shadow-md"
              >
                <div className="relative aspect-video overflow-hidden bg-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={b.url}
                    alt={b.kategori}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-all duration-300 group-hover:bg-black/20">
                    <ExternalLink size={20} className="text-white opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </div>
                <div className="p-3 text-xs">
                  <div className="font-semibold text-slate-700">{b.kategori}</div>
                  <div className="font-medium text-slate-500">{formatRupiah(b.nominal)}</div>
                  {b.keterangan && (
                    <div className="mt-1 line-clamp-2 text-[10px] text-slate-400" title={b.keterangan}>
                      {b.keterangan}
                    </div>
                  )}
                </div>
              </a>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}