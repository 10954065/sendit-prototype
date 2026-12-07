"use client";

import { Bell, Compass, House, MessageCircleHeart, Settings, Shield, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreatorCredit } from "@/components/brand/creator-credit";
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

function Badge({ n, ring = "border-bg" }: { n: number; ring?: string }) {
  if (n <= 0) return null;
  return (
    <span className={cn("absolute -right-2 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 bg-coral px-1 text-[11px] font-extrabold text-[#16121F]", ring)}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/**
 * Mobile bottom navigation (hidden ≥ lg): a floating dark pill above the home indicator.
 * The current tab grows into a cream pill with its label; the others are just icons.
 */
export function BottomNav() {
  const pathname = usePathname();
  const counts = useCounts();
  return (
    <nav aria-label="Primary" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">
      <ul className="pointer-events-auto mx-auto flex h-[var(--nav-height)] max-w-md items-center gap-1 rounded-full bg-spotlight/95 p-1.5 shadow-[0_14px_34px_-10px_rgba(22,18,31,0.6)] ring-1 ring-white/10 backdrop-blur-md">
        {ITEMS.map(({ href, label, icon: Icon, badge }) => {
          const active = isActive(pathname, href);
          const n = badge ? counts[badge] : 0;
          return (
            <li key={href} className={cn("flex h-full min-w-11 transition-[flex-grow] duration-300 ease-out", active ? "grow-[2.1]" : "grow")}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={n > 0 ? `${label}, ${n} new` : label}
                data-testid={`nav-${label.toLowerCase()}`}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-full transition-[background-color,color,transform] duration-300 ease-out active:scale-95",
                  active ? "bg-cream text-[#16121F] shadow-[0_4px_14px_-4px_rgba(255,246,234,0.45)]" : "text-cream/65 hover:text-cream",
                )}
              >
                <span className="relative inline-flex">
                  <Icon className={cn("size-[22px] transition-colors", active && "text-[#E8462A]")} strokeWidth={active ? 2.5 : 2} aria-hidden="true" />
                  <Badge n={n} ring={active ? "border-cream" : "border-spotlight"} />
                </span>
                <span className={cn("whitespace-nowrap text-[13px] font-extrabold", active ? "motion-safe:animate-label-in max-[359px]:sr-only" : "sr-only")}>{label}</span>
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
      <div className="mt-auto space-y-1">
        <p className="px-4 text-center text-xs text-muted">Say it lowkie. Answer it loud.</p>
        <CreatorCredit className="px-0 text-xs" />
      </div>
    </aside>
    </div>
  );
}
