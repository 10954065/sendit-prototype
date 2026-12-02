import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Flame, MessageCircleHeart, ShieldAlert, UserCog } from "lucide-react";
import { EmptyBellArt, EmptyState } from "@/components/brand/illustrations";
import { MarkAllRead } from "@/components/settings/mark-all-read";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { listNotifications } from "@/server/services/notifications";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

const ICONS = { new_message: MessageCircleHeart, answer_reaction: Flame, moderation: ShieldAlert, security: ShieldAlert, account: UserCog, appeal_update: Bell } as const;

export default async function NotificationsPage() {
  const viewer = await requirePageProfile("/notifications");
  const items = await listNotifications(viewer.user.id);
  const unread = items.some((n) => !n.readAt);
  return (
    <>
      <PageHeader title="Alerts" actions={unread ? <MarkAllRead /> : undefined} />
      {items.length === 0 ? (
        <EmptyState art={<EmptyBellArt />} title="All quiet" body="New messages, reactions and account updates show up here." />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const Icon = ICONS[n.type] ?? Bell;
            const content = (
              <>
                <span className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ink", n.readAt ? "bg-surface-2" : "bg-lime text-[#16121F]")}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block", n.readAt ? "font-semibold" : "font-extrabold")}>{n.title}</span>
                  {n.body ? <span className="block text-sm text-muted">{n.body}</span> : null}
                  <span className="mt-0.5 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                </span>
              </>
            );
            return (
              <li key={n.id}>
                {n.href ? (
                  <Link href={n.href} className="flex gap-3 rounded-[1.5rem] border-2 border-line bg-surface p-3 hover:border-ink/40">{content}</Link>
                ) : (
                  <div className="flex gap-3 rounded-[1.5rem] border-2 border-line bg-surface p-3">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
