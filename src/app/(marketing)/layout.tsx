import { PublicShell } from "@/components/shell/public-chrome";
import { getViewer } from "@/server/auth/viewer";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  return <PublicShell signedIn={Boolean(viewer)}>{children}</PublicShell>;
}
