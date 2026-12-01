"use client";

import { useState } from "react";
import { Briefcase, ShieldCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { CabangOption } from "@/modules/cabang/queries";
import type { DriverDTO } from "@/modules/driver/queries";
import { DriverTable } from "@/modules/driver/components/driver-table";
import type { SalesDTO } from "@/modules/sales-user/queries";
import { SalesTable } from "@/modules/sales-user/components/sales-table";
import type { AdminUserDTO } from "../queries";
import { AdminUserTable } from "./admin-user-table";

type TabKey = "admin" | "driver" | "sales";

export function AkunTabs({
  initialTab = "admin",
  admins,
  drivers,
  salesList,
  cabangs,
}: {
  initialTab?: TabKey;
  admins: AdminUserDTO[];
  drivers: DriverDTO[];
  salesList: SalesDTO[];
  cabangs: CabangOption[];
}) {
  const [tab, setTab] = useState<TabKey>(initialTab);

  const tabs: Array<{
    key: TabKey;
    label: string;
    count: number;
    icon: typeof ShieldCheck;
  }> = [
    { key: "admin", label: "Admin & Staf", count: admins.length, icon: ShieldCheck },
    { key: "driver", label: "Driver", count: drivers.length, icon: Truck },
    { key: "sales", label: "Sales", count: salesList.length, icon: Briefcase },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(({ key, label, count, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition",
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <Icon size={16} />
              {label}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-semibold",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600"
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "admin" && <AdminUserTable data={admins} cabangs={cabangs} />}
      {tab === "driver" && <DriverTable data={drivers} />}
      {tab === "sales" && <SalesTable data={salesList} />}
    </div>
  );
}
