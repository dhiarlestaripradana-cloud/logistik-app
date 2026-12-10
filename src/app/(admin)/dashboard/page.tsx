import Link from "next/link";
import { Truck, Store, Users, Wallet, AlertTriangle, FileText, Hourglass, TrendingUp, Briefcase } from "lucide-react";
import { prisma } from "@/lib/db";
import { requirePagePermission, resolveCabangScope } from "@/lib/auth-guard";
import { BATAS_SERVIS_KM } from "@/lib/utils/armada";
import { formatRupiah } from "@/lib/utils/date";
import { getSemuaCabangOptions } from "@/modules/cabang/queries";
import { getKendaraanList } from "@/modules/kendaraan/queries";
import { getDriverList } from "@/modules/driver/queries";
import { getSalesList } from "@/modules/sales-user/queries";
import { getSaldoKasDetail, getSaldoKasPerCabang } from "@/modules/kas/queries";
import { getDanaPendingDetail, getTripAktifCount } from "@/modules/perjalanan/queries";
import { getAntrianVerifikasi } from "@/modules/verifikasi/queries";
import { getAlertHargaDealKedaluwarsa } from "@/modules/penawaran/queries";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ cabangId?: string }>;
}) {
  const ctx = await requirePagePermission("dashboard");
  const sp = await searchParams;
  const scopedCabangId = resolveCabangScope(ctx, sp.cabangId);
  const canChooseCabang = ctx.cabangId === null;
  const canKunjunganSales =
    ctx.isSuperAdmin || ctx.allowedMenus.includes("kunjungan_sales");

  const [
    kendaraan,
    drivers,
    salesUsers,
    saldoDetail,
    saldoPerCabang,
    danaPendingDetail,
    tripAktif,
    customerCount,
    driverCount,
    antrianVerif,
    semuaCabang,
    alertHargaDeal,
    antrianNegoSales,
    antrianBatalSales,
    antrianCustomerBaru,
  ] = await Promise.all([
    getKendaraanList(),
    getDriverList(),
    getSalesList(),
    getSaldoKasDetail(scopedCabangId),
    canChooseCabang ? getSaldoKasPerCabang() : Promise.resolve([]),
    getDanaPendingDetail(scopedCabangId),
    getTripAktifCount(scopedCabangId),
    prisma.customer.count({ where: { isActive: true, statusVerifikasi: "DISETUJUI" } }),
    prisma.user.count({ where: { role: "DRIVER", isActive: true } }),
    getAntrianVerifikasi(scopedCabangId),
    canChooseCabang ? getSemuaCabangOptions() : Promise.resolve([]),
    ctx.isSuperAdmin ? getAlertHargaDealKedaluwarsa() : Promise.resolve([]),
    ctx.isSuperAdmin
      ? prisma.kunjunganSales.count({
          where: { status: "MENUNGGU_VERIFIKASI_NEGO" },
        })
      : Promise.resolve(0),
    canKunjunganSales
      ? prisma.kunjunganSales.count({
          where: { status: "MENUNGGU_VERIFIKASI_BATAL" },
        })
      : Promise.resolve(0),
    ctx.isSuperAdmin
      ? prisma.customer.count({
          where: { statusVerifikasi: "MENUNGGU_VERIFIKASI" },
        })
      : Promise.resolve(0),
  ]);
  const totalAntrianSales =
    antrianNegoSales + antrianBatalSales + antrianCustomerBaru;

  const selectedCabangNama = scopedCabangId
    ? ctx.cabangNama ??
      semuaCabang.find((c) => c.id === scopedCabangId)?.nama ??
      null
    : null;

  const kasEfektif = saldoDetail.total - danaPendingDetail.total;
  const kasEfektifTunai = saldoDetail.tunai - danaPendingDetail.tunai;
  const kasEfektifRekening = saldoDetail.rekening - danaPendingDetail.rekening;

  const alertsKendaraan = kendaraan
    .filter((k) => k.status !== "NONAKTIF")
    .flatMap((k) => [
      { plat: k.nomorPolisi, jenis: `Pajak STNK (s/d ${k.pajakBerlakuSampai})`, alert: k.pajakAlert },
      ...(k.kirAlert ? [{ plat: k.nomorPolisi, jenis: `KIR (s/d ${k.kirBerlakuSampai})`, alert: k.kirAlert }] : []),
      ...(k.sisaKmServis <= BATAS_SERVIS_KM
        ? [
            {
              plat: k.nomorPolisi,
              jenis: "Servis Armada",
              alert: {
                level: "MERAH" as const,
                label: `Sisa ${k.sisaKmServis.toLocaleString("id-ID")} KM`,
                sisaHari: 0,
              },
            },
          ]
        : []),
    ]);

  const alertsSimDriver = drivers
    .filter((d) => d.isActive)
    .flatMap((d) =>
      d.sims.map((s) => ({
        plat: `Driver: ${d.nama}`,
        jenis: `SIM ${s.jenisSim.replaceAll("_", " ")} (${s.noSim}) · s/d ${s.masaBerlakuSim}`,
        alert: s.alert,
      }))
    );

  const alertsSimSales = salesUsers
    .filter((s) => s.isActive)
    .flatMap((u) =>
      u.sims.map((s) => ({
        plat: `Sales: ${u.nama}`,
        jenis: `SIM ${s.jenisSim.replaceAll("_", " ")} (${s.noSim}) · s/d ${s.masaBerlakuSim}`,
        alert: s.alert,
      }))
    );

  const alerts = [...alertsKendaraan, ...alertsSimDriver, ...alertsSimSales]
    .filter((a) => a.alert.level !== "HIJAU")
    .sort((a, b) => a.alert.sisaHari - b.alert.sisaHari);

  const cabangQuery = scopedCabangId ? `?cabangId=${scopedCabangId}` : "";
  const cardsKeuangan = [
    {
      label: selectedCabangNama ? `Saldo Kas ${selectedCabangNama}` : "Saldo Kas Gabungan",
      value: formatRupiah(saldoDetail.total),
      sub: `Tunai ${formatRupiah(saldoDetail.tunai)} · Rekening ${formatRupiah(saldoDetail.rekening)}`,
      icon: Wallet,
      href: `/kas${cabangQuery}`,
    },
    {
      label: "Dana Pending (Kasbon)",
      value: formatRupiah(danaPendingDetail.total),
      sub: `Tunai ${formatRupiah(danaPendingDetail.tunai)} · Transfer ${formatRupiah(danaPendingDetail.rekening)}`,
      icon: Hourglass,
      href: `/perjalanan${cabangQuery}`,
    },
    {
      label: "Kas Efektif",
      value: formatRupiah(kasEfektif),
      sub: `Tunai ${formatRupiah(kasEfektifTunai)} · Rekening ${formatRupiah(kasEfektifRekening)}`,
      icon: Wallet,
      href: `/kas${cabangQuery}`,
    },
    {
      label: "Trip Aktif",
      value: String(tripAktif),
      sub: "Surat Jalan dalam proses",
      icon: FileText,
      href: `/perjalanan${cabangQuery}`,
    },
  ];
  const cards = [
    { label: "Armada Terdaftar (Global)", value: String(kendaraan.length), icon: Truck, href: "/kendaraan" },
    { label: "Customer Aktif (Global)", value: String(customerCount), icon: Store, href: "/customer" },
    { label: "Driver Aktif (Global)", value: String(driverCount), icon: Users, href: ctx.isSuperAdmin ? "/akun?tab=driver" : "/driver" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Dashboard{selectedCabangNama ? ` — Cabang ${selectedCabangNama}` : ""}
          </h1>
          <p className="text-sm text-slate-500">
            Ringkasan operasional. Kas Efektif = Saldo Buku − Dana Pending (kasbon trip aktif).
          </p>
        </div>

        {canChooseCabang && (
          <form method="GET" className="flex items-end gap-2">
            <div>
              <label
                htmlFor="dash-cabang"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Cakupan Cabang
              </label>
              <select
                suppressHydrationWarning
                id="dash-cabang"
                name="cabangId"
                defaultValue={scopedCabangId ?? ""}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-slate-900"
              >
                <option value="">Semua Cabang (Gabungan)</option>
                {semuaCabang.map((c) => (
                  <option key={c.id} value={c.id}>
                    Cabang {c.nama} ({c.kode})
                  </option>
                ))}
              </select>
            </div>
            <button
              suppressHydrationWarning
              type="submit"
              className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Terapkan
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cardsKeuangan.map(({ label, value, sub, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
          >
            <div className="flex items-center gap-2 text-slate-500">
              <Icon size={16} />
              <span className="text-xs font-medium">{label}</span>
            </div>
            <div className="mt-2 text-xl font-semibold text-slate-900">{value}</div>
            <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
          </Link>
        ))}
      </div>

      {canChooseCabang && !scopedCabangId && saldoPerCabang.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {saldoPerCabang.map((c) => (
            <Link
              key={c.cabangId}
              href={`/dashboard?cabangId=${c.cabangId}`}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition hover:border-slate-300 hover:bg-white"
            >
              <div className="text-xs font-medium text-slate-500">
                Saldo Kas Cabang {c.nama}
              </div>
              <div className="mt-0.5 text-base font-semibold text-slate-900">
                {formatRupiah(c.saldo)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Tunai {formatRupiah(c.saldoTunai)} · Rekening {formatRupiah(c.saldoRekening)}
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {cards.map(({ label, value, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-sm"
          >
            <div className="flex items-center gap-2 text-slate-500">
              <Icon size={16} />
              <span className="text-xs font-medium">{label}</span>
            </div>
            <div className="mt-2 text-xl font-semibold text-slate-900">{value}</div>
          </Link>
        ))}
      </div>

      {canKunjunganSales && totalAntrianSales > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-300 bg-orange-50 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <Briefcase size={18} />
            </div>
            <div>
              <div className="text-sm font-semibold text-orange-950">
                {ctx.isSuperAdmin
                  ? `${totalAntrianSales} Pengajuan Sales Menunggu Verifikasi (${[
                      antrianCustomerBaru > 0 ? `${antrianCustomerBaru} Customer Baru` : null,
                      antrianNegoSales > 0 ? `${antrianNegoSales} Nego Harga` : null,
                      antrianBatalSales > 0 ? `${antrianBatalSales} Batal Kunjungan` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")})`
                  : `${antrianBatalSales} Pengajuan Batal Kunjungan Sales Menunggu Verifikasi`}
              </div>
              <div className="text-xs text-orange-800">
                {ctx.isSuperAdmin
                  ? "Tinjau pengajuan customer baru, negosiasi harga, maupun bukti pembatalan kunjungan lapangan sales."
                  : "Tinjau alasan & bukti foto pembatalan kunjungan lapangan sales."}
              </div>
            </div>
          </div>
          <Link
            href="/kunjungan-sales?tab=verifikasi"
            className="rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-orange-700"
          >
            {ctx.isSuperAdmin ? "Buka Verifikasi Sales →" : "Verifikasi Batal →"}
          </Link>
        </div>
      )}

      {ctx.isSuperAdmin && alertHargaDeal.length > 0 && (
        <div className="rounded-xl border border-red-300 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-5 py-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={17} className="text-red-600" />
              <h2 className="font-semibold text-red-950">
                Radar Harga DEAL Terdampak Kenaikan Bahan Baku ({alertHargaDeal.length})
              </h2>
            </div>
            <Link
              href="/penawaran#radar-harga-deal"
              className="text-sm font-medium text-red-700 hover:underline"
            >
              Kelola di Penawaran →
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {alertHargaDeal.slice(0, 5).map((al) => {
              const qp = new URLSearchParams({
                customer: al.namaCustomer,
                barang: al.barangKey,
                ...(al.cabangHargaId ? { cabangHargaId: al.cabangHargaId } : {}),
              }).toString();
              return (
                <li
                  key={al.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge level={al.level}>
                      {al.level === "MERAH"
                        ? `RUGI ${formatRupiah(al.marginAktualSatuan)}/${al.satuan}`
                        : `MARGIN ${al.marginAktualPersen}%`}
                    </Badge>
                    <span className="font-semibold text-slate-900">
                      {al.namaCustomer}
                    </span>
                    <span className="text-xs text-slate-500">
                      {al.namaBarang} · DEAL {formatRupiah(al.hargaDealNetSatuan)} vs HPP Kini{" "}
                      <strong className="text-red-700">
                        {formatRupiah(al.hppTerbaru)}
                      </strong>
                    </span>
                  </div>
                  <Link
                    href={`/penawaran/buat-baru?${qp}`}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    + Buat SPH Baru →
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {antrianVerif.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold text-slate-900">
              📋 Trip Menunggu Verifikasi ({antrianVerif.length})
            </h2>
            <Link href={`/verifikasi${cabangQuery}`} className="text-sm font-medium text-blue-600 hover:underline">
              Buka Verifikasi →
            </Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {antrianVerif.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">{a.nomorSj}</span>
                  {canChooseCabang && <Badge level="BIRU">{a.cabangNama}</Badge>}
                  <span className="text-slate-500">{a.driver} · {a.kendaraan}</span>
                </div>
                <Link href={`/verifikasi/${a.id}`} className="text-xs font-medium text-blue-600 hover:underline">
                  Periksa →
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <AlertTriangle size={17} className="text-amber-500" />
          <h2 className="font-semibold text-slate-900">
            Panel Alert Dokumen (SIM Driver, Pajak STNK, KIR &amp; Servis — H-30)
          </h2>
        </div>
        {alerts.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-400">
            ✅ Tidak ada alert. Semua SIM driver &amp; dokumen armada aman (di atas 30 hari).
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {alerts.map((a, i) => (
              <li key={i} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{a.plat}</span>
                  <span className="ml-2 text-slate-500">{a.jenis}</span>
                </div>
                <Badge level={a.alert.level}>{a.alert.label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
