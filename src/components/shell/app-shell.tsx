import { getViewer } from "@/server/auth/viewer";
import { unreadCount } from "@/server/services/inbox";
import { unreadNotificationCount } from "@/server/services/notifications";
import { EdgeSwipeBack } from "./edge-swipe-back";
import { BottomNav, SideNav } from "./nav";
import { RealtimeCountsProvider } from "./realtime";
import { PublicHeader, PublicFooter } from "./public-chrome";
import { SuspendedBanner } from "./suspended-banner";

/** Authenticated app chrome: sidebar on desktop, bottom nav on phones. */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer();
  if (!viewer?.profile?.onboardedAt) {
    return (
      <>
        <PublicHeader signedIn={Boolean(viewer)} />
        <main className="mx-auto w-full max-w-3xl px-safe pb-16">{children}</main>
        <PublicFooter />
      </>
    );
  }
  const [messages, notifications] = await Promise.all([unreadCount(viewer.user.id), unreadNotificationCount(viewer.user.id)]);
  return (
    <RealtimeCountsProvider initial={{ messages, notifications }}>
      {/* The edge-swipe zone must cover the screen edge itself, so it wraps the whole shell. */}
      <EdgeSwipeBack>
      <div className="flex min-h-dvh">
        <SideNav isStaff={Boolean(viewer.role)} />
        <div className="min-w-0 flex-1">
          {viewer.profile.status === "suspended" ? <SuspendedBanner /> : null}
          <main className="mx-auto w-full max-w-2xl px-safe pb-nav pt-safe lg:max-w-3xl lg:px-10 lg:pb-12">{children}</main>
        </div>
      </div>
      </EdgeSwipeBack>
      <BottomNav />
    </RealtimeCountsProvider>
  );
}
