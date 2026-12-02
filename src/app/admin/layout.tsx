import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { requirePageRole } from "@/server/auth/viewer";
import { countOpenReports } from "@/server/services/moderation";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Lowkie Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requirePageRole();
  const openReports = await countOpenReports();
  return (
    <AdminShell role={viewer.role} isAdmin={viewer.role === "admin"} openReports={openReports}>
      {children}
    </AdminShell>
  );
}
