import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requirePageRole } from "@/server/auth/viewer";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Lowkie Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requirePageRole();
  return (
    <div className="min-h-dvh pb-safe pt-safe">
      <header className="sticky top-0 z-40 border-b-2 border-ink/10 bg-bg/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-safe">
          <Link href="/admin" className="flex items-center gap-2"><Logo size={30} /><span className="rounded-full bg-ink px-2 py-0.5 text-xs font-extrabold text-bg">{viewer.role}</span></Link>
          <Link href="/home" className="inline-flex min-h-11 items-center text-sm font-bold underline">Back to app</Link>
        </div>
        <AdminTabs isAdmin={viewer.role === "admin"} />
      </header>
      <main className="mx-auto max-w-6xl px-safe py-6">{children}</main>
    </div>
  );
}
