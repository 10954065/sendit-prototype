import { AppShell } from "@/components/shell/app-shell";
import { requirePageProfile } from "@/server/auth/viewer";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requirePageProfile();
  return <AppShell>{children}</AppShell>;
}
