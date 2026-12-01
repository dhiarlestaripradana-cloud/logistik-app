import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getActiveAdminContext } from "@/lib/auth-guard";
import { getDefaultAdminHome } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role === "DRIVER") redirect("/tugas");
  if (session.user.role === "SALES") redirect("/sales");

  const ctx = await getActiveAdminContext();
  if (!ctx) redirect("/login?expired=1");
  redirect(getDefaultAdminHome(ctx.role, ctx.allowedMenus));
}
