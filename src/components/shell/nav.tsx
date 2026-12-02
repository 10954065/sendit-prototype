"use client";

import { Bell, Compass, House, MessageCircleHeart, Settings, Shield, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { useCounts } from "./realtime";

const ITEMS = [
  { href: "/home", label: "Home", icon: House, badge: null },
  { href: "/inbox", label: "Inbox", icon: MessageCircleHeart, badge: "messages" },
  { href: "/answers", label: "Discover", icon: Compass, badge: null },
  { href: "/notifications", label: "Alerts", icon: Bell, badge: "notifications" },
  { href: "/me", label: "Me", icon: UserRound, badge: null },
] as const;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg bg-coral px-1 text-[11px] font-extrabold text-[#16121F]">
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** Mobile bottom navigation (hidden ≥ lg). Respects the home-indicator safe area. */
export function BottomNav() {
  const pathname = usePathname();
  const counts = useCounts();
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-ink/10 bg-bg/95 pb-safe backdrop-blur-md lg:hidden">
      <ul className="mx-auto grid h-[var(--nav-height)] max-w-lg grid-cols-5 px-1">
        {ITEMS.map(({ href, label, icon: Icon, badge }) => {
          const active = isActive(pathname, href);
          const n = badge ? counts[badge] : 0;
          return (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={n > 0 ? `${label}, ${n} new` : label}
                className={cn("flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold transition-colors", active ? "text-ink" : "text-ink/70")}
              >
                <span className={cn("relative inline-flex h-8 w-12 items-center justify-center rounded-full transition-colors", active && "bg-lime text-[#16121F]")}>
                  <Icon className="size-[22px]" strokeWidth={active ? 2.6 : 2} aria-hidden="true" />
                  <Badge n={n} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop sidebar (≥ lg). */
export function SideNav({ isStaff }: { isStaff: boolean }) {
  const pathname = usePathname();
  const counts = useCounts();
  const items = [...ITEMS, { href: "/settings", label: "Settings", icon: Settings, badge: null }, ...(isStaff ? [{ href: "/admin", label: "Admin", icon: Shield, badge: null }] : [])];
  return (
    <div className="hidden shrink-0 border-r-2 border-ink/10 lg:block">
    <aside className="sticky top-0 flex h-dvh w-64 flex-col px-4 py-6">
      <Link href="/home" className="mb-8 px-3" aria-label="Lowkie home">
        <Logo size={36} />
      </Link>
      <nav aria-label="Primary">
        <ul className="space-y-1">
          {items.map(({ href, label, icon: Icon, badge }) => {
            const active = isActive(pathname, href);
            const n = badge ? counts[badge as "messages" | "notifications"] : 0;
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-12 items-center gap-3 rounded-full px-4 font-bold transition-colors", active ? "bg-ink text-bg" : "hover:bg-ink/5")}
                >
                  <Icon className="size-5" aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  {n > 0 ? <span className="rounded-full bg-coral px-2 text-xs font-extrabold text-[#16121F]">{n > 99 ? "99+" : n}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <p className="mt-auto px-4 text-xs text-muted">Say it lowkie. Answer it loud.</p>
    </aside>
    </div>
  );
}
