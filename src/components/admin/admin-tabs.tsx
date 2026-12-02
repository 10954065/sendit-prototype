"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AdminTabs({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const tabs = [
    { href: "/admin", label: "Overview" },
    { href: "/admin/reports", label: "Reports" },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/appeals", label: "Appeals" },
    { href: "/admin/analytics", label: "Analytics" },
    ...(isAdmin ? [{ href: "/admin/settings", label: "Settings" }, { href: "/admin/audit", label: "Audit log" }] : []),
  ];
  return (
    <nav aria-label="Admin" className="scrollbar-none mx-auto flex max-w-6xl gap-1 overflow-x-auto px-safe pb-2">
      {tabs.map((t) => {
        const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-bold", active ? "bg-ink text-bg" : "hover:bg-ink/5")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
