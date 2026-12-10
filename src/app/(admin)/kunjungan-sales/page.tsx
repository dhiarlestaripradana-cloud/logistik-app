import { requirePagePermission } from "@/lib/auth-guard";
import { formatDateInputWIB, todayDateWIB } from "@/lib/utils/date";
import { getSalesAktifOptions } from "@/modules/sales-user/queries";
import { getPendingCustomersList } from "@/modules/customer/queries";
import {
  getKunjunganSalesList,
  getOpsiKunjunganSales,
} from "@/modules/kunjungan-sales/queries";
import { KunjunganSalesAdmin } from "@/modules/kunjungan-sales/components/kunjungan-sales-admin";

export const dynamic = "force-dynamic";

export default async function KunjunganSalesPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    dari?: string;
    sampai?: string;
    salesId?: string;
    kategori?: string;
    status?: string;
  }>;
}) {
  const ctx = await requirePagePermission("kunjungan_sales");
  const sp = await searchParams;

  const filter = {
    dari: sp.dari || undefined,
    sampai: sp.sampai || undefined,
    salesId: sp.salesId || undefined,
    kategori: sp.kategori || undefined,
    status: sp.status || undefined,
  };

  const [kunjunganList, salesList, opsi, pendingCustomers] = await Promise.all([
    getKunjunganSalesList(filter, ctx.isSuperAdmin),
    getSalesAktifOptions(),
    getOpsiKunjunganSales(),
    ctx.isSuperAdmin ? getPendingCustomersList() : Promise.resolve([]),
  ]);

  const initialTab = sp.tab === "verifikasi" ? "verifikasi" : "monitoring";

  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-900">
        Kunjungan &amp; Aktivitas Sales
      </h1>
      <p className="text-sm text-slate-500">
        Penjadwalan kunjungan sales (Visit, Trial Produk, &amp; Penawaran Harga),
        monitoring foto realtime &amp; GPS lapangan, serta verifikasi customer baru,
        negosiasi harga, dan pembatalan. 100% terpisah dari Surat Jalan Driver &amp;
        Buku Kas (uang satpam/gudang Rp 0).
      </p>

      <div className="pt-4">
        <KunjunganSalesAdmin
          initialTab={initialTab}
          kunjunganList={kunjunganList}
          pendingCustomers={pendingCustomers}
          salesList={salesList}
          customers={opsi.customers}
          penawaranList={opsi.penawaranList}
          barangTrialList={opsi.barangTrialList}
          isSuperAdmin={ctx.isSuperAdmin}
          defaultTanggal={formatDateInputWIB(todayDateWIB())}
          filter={filter}
        />
      </div>
    </div>
  );
}
