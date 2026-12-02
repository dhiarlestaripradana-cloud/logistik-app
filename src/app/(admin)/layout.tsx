import { redirect } from "next/navigation";
import { getActiveAdminContext } from "@/lib/auth-guard";
import { getVisibleNavLinks } from "@/lib/permissions";
import { AdminSidebar, AdminMobileLogoutButton } from "@/components/admin-sidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getActiveAdminContext();
  if (!ctx) {
    redirect("/login?expired=1");
  }

  const visibleNav = getVisibleNavLinks(ctx.role, ctx.allowedMenus);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar — tersembunyi di layar kecil, tampil di md+ */}
      <div className="fixed inset-y-0 left-0 z-40 hidden w-64 md:block">
        <AdminSidebar
          nama={ctx.nama}
          role={ctx.role}
          namaRole={ctx.namaRole}
          cabangNama={ctx.cabangNama}
          allowedMenus={ctx.allowedMenus}
        />
      </div>

      <div className="min-w-0 flex-1 md:pl-64">
        {/* Bar navigasi ringkas untuk layar kecil */}
        <div className="sticky top-0 z-30 flex items-center gap-3 overflow-x-auto border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          {visibleNav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-full border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700"
            >
              {item.label}
            </a>
          ))}
          <AdminMobileLogoutButton />
        </div>

        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
