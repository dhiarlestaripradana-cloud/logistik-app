import { redirect } from "next/navigation";
import { verifyActiveSession } from "@/lib/auth-guard";
import { SalesBottomNav } from "@/components/sales-bottom-nav";

export default async function SalesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await verifyActiveSession(["SALES"]);
  if (!session) {
    redirect("/login?expired=1");
  }

  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 shadow-sm">
      <header className="sticky top-0 z-30 border-b border-emerald-500/30 bg-emerald-700 px-4 py-3 text-white">
        <div className="text-[11px] font-medium text-emerald-100">
          Portal Sales Lapangan · PT Dhiar Lestari Pradana
        </div>
        <div className="text-base font-semibold">
          Halo, {session.user.nama} 👋
        </div>
      </header>

      <main className="px-4 pb-24 pt-4">{children}</main>

      <SalesBottomNav />
    </div>
  );
}
