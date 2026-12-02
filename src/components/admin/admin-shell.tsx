"use client";

import { ArrowLeft, BarChart3, Flag, LayoutDashboard, Menu, Scale, ScrollText, Settings, Users, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { useSwipe } from "@/lib/use-swipe";

interface Section {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

function sections(isAdmin: boolean, openReports: number): Section[] {
  return [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/reports", label: "Reports", icon: Flag, badge: openReports },
    { href: "/admin/users", label: "Users", icon: Users },
    { href: "/admin/appeals", label: "Appeals", icon: Scale },
    { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
    ...(isAdmin
      ? [
          { href: "/admin/settings", label: "Settings", icon: Settings },
          { href: "/admin/audit", label: "Audit log", icon: ScrollText },
        ]
      : []),
  ];
}

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

/** Opening the drawer from the left edge; content swipes ignore this zone. */
const EDGE_PX = 24;

function NavList({ items, pathname, onNavigate }: { items: Section[]; pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-1">
      {items.map(({ href, label, icon: Icon, badge }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-bold transition-colors",
                active ? "bg-ink text-bg" : "text-ink hover:bg-ink/5 active:bg-ink/10",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {badge ? <span className="rounded-full bg-coral px-2 py-0.5 text-xs font-extrabold text-[#16121F]" aria-label={`${badge} open`}>{badge}</span> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RoleBadge({ role }: { role: string }) {
  return <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-extrabold text-bg">{role}</span>;
}

type Props = { role: string; isAdmin: boolean; openReports: number; children: React.ReactNode };

/**
 * Admin chrome. Desktop: a fixed sidebar. Phones: a top bar with a menu button that opens
 * a slide-in sidebar (also opened by swiping in from the left edge, closed by swiping left,
 * tapping outside or Esc). Swiping the page sideways moves between sections.
 */
export function AdminShell({ role, isAdmin, openReports, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const items = sections(isAdmin, openReports);
  const current = items.find((s) => isActive(pathname, s.href));
  // The drawer remembers which page it was opened on, so navigating anywhere closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (value: boolean) => setOpenOn(value ? pathname : null);
  const [drawerDrag, setDrawerDrag] = useState(0);
  const [contentDrag, setContentDrag] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Esc closes; the page behind stops scrolling while the drawer is open.
  useEffect(() => {
    if (!open) return;
    const button = menuButton.current;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawer.current?.querySelector<HTMLElement>("a, button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      button?.focus({ preventScroll: true });
    };
  }, [open]);

  // Edge swipe opens the sidebar.
  useSwipe(root, {
    edge: EDGE_PX,
    threshold: 50,
    enabled: !open,
    onSwipe: (dir) => dir === "right" && setOpen(true),
  });
  // Swipe the open sidebar left to close it; it follows the finger.
  useSwipe(drawer, {
    threshold: 60,
    enabled: open,
    onMove: (dx) => setDrawerDrag(Math.min(0, dx)),
    onSwipe: (dir) => dir === "left" && setOpen(false),
  });
  // Swipe the page to move between sections; on a detail page, swipe right goes back.
  const index = items.findIndex((s) => s.href === pathname);
  useSwipe(content, {
    threshold: 80,
    ignoreEdge: EDGE_PX,
    enabled: !open,
    onMove: (dx) => setContentDrag(Math.max(-50, Math.min(50, dx * 0.3))),
    onSwipe: (dir) => {
      if (index === -1) {
        if (dir === "right") router.back();
        return;
      }
      const next = items[dir === "left" ? index + 1 : index - 1];
      if (next) router.push(next.href);
    },
  });

  return (
    <div ref={root} className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r-2 border-ink/10 p-4 lg:flex" aria-label="Admin">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2"><Logo size={30} /><RoleBadge role={role} /></Link>
        <nav aria-label="Admin sections" className="flex-1"><NavList items={items} pathname={pathname} /></nav>
        <Link href="/home" className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-sm font-bold text-muted hover:bg-ink/5 hover:text-ink"><ArrowLeft className="size-5" aria-hidden="true" /> Back to app</Link>
      </aside>

      <div className="min-w-0 flex-1 pb-safe">
        {/* Phone top bar */}
        <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-bg/95 pt-safe backdrop-blur-md lg:hidden">
          <div className="flex h-14 items-center gap-2 px-safe">
            <button
              ref={menuButton}
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open admin menu"
              aria-expanded={open}
              aria-controls="admin-drawer"
              data-testid="admin-menu"
              className="-ml-2 inline-flex size-11 items-center justify-center rounded-full hover:bg-ink/5 active:bg-ink/10"
            >
              <Menu className="size-6" />
            </button>
            <p className="min-w-0 flex-1 truncate font-display text-lg font-extrabold">{current?.label ?? "Admin"}</p>
            {openReports > 0 && current?.href !== "/admin/reports" ? (
              <Link href="/admin/reports" className="inline-flex h-9 items-center gap-1 rounded-full bg-coral px-3 text-xs font-extrabold text-[#16121F]"><Flag className="size-3.5" aria-hidden="true" /> {openReports}</Link>
            ) : null}
            <RoleBadge role={role} />
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-safe py-6 lg:px-10 lg:py-8">
          <div
            ref={content}
            style={{ transform: contentDrag ? `translateX(${contentDrag}px)` : undefined, transition: contentDrag ? "none" : "transform 200ms cubic-bezier(0.16, 1, 0.3, 1)" }}
          >
            {children}
          </div>
        </main>
      </div>

      {/* Phone slide-in sidebar */}
      <div className={cn("fixed inset-0 z-50 lg:hidden", open ? "pointer-events-auto" : "pointer-events-none")} aria-hidden={!open}>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close admin menu"
          onClick={() => setOpen(false)}
          className={cn("absolute inset-0 bg-[#16121F]/50 transition-opacity duration-200", open ? "opacity-100" : "opacity-0")}
        />
        <nav
          ref={drawer}
          id="admin-drawer"
          aria-label="Admin sections"
          data-testid="admin-drawer"
          inert={!open}
          className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col border-r-2 border-ink bg-surface p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-pop"
          style={{
            transform: open ? `translateX(${drawerDrag}px)` : "translateX(-105%)",
            transition: drawerDrag ? "none" : "transform 260ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="mb-5 flex items-center justify-between gap-2">
            <Link href="/admin" className="flex items-center gap-2 px-1"><Logo size={28} /><RoleBadge role={role} /></Link>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close admin menu" className="-mr-1 inline-flex size-11 items-center justify-center rounded-full hover:bg-ink/5">
              <X className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto"><NavList items={items} pathname={pathname} onNavigate={() => setOpen(false)} /></div>
          <Link href="/home" className="mt-3 flex min-h-12 items-center gap-3 rounded-2xl border-2 border-line px-3 text-sm font-bold hover:border-ink/40"><ArrowLeft className="size-5" aria-hidden="true" /> Back to app</Link>
        </nav>
      </div>
    </div>
  );
}
