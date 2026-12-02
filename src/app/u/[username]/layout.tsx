import { AppShell } from "@/components/shell/app-shell";

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
