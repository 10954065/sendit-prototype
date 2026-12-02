import type { Metadata } from "next";
import { AppealForm, ChangePassword, DeleteAccount, ResendVerification } from "@/components/settings/account-tools";
import { PageHeader } from "@/components/shell/page-header";
import { requirePageProfile } from "@/server/auth/viewer";
import { listUserModerationHistory } from "@/server/services/moderation";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Account" };

const ACTION_COPY: Record<string, string> = {
  warn_user: "Warning", suspend_user: "Account suspended", ban_user: "Account banned", reinstate_user: "Account reinstated",
  remove_content: "Content removed", hide_content: "Content hidden", restore_content: "Content restored", dismiss_report: "Report dismissed",
};

function Card({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="space-y-3 rounded-[1.5rem] border-2 border-line bg-surface p-5">
      <h2 className="font-display text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default async function AccountPage() {
  const viewer = await requirePageProfile("/settings/account");
  const history = await listUserModerationHistory(viewer.user.id);
  const openAppeal = history.appeals.find((a) => a.status === "open");
  const latestAction = history.actions.find((a) => a.action !== "reinstate_user");
  return (
    <div className="space-y-5 pb-6">
      <PageHeader title="Account" back="/settings" />
      <Card title="Email">
        <p className="break-all font-semibold">{viewer.user.email}</p>
        {viewer.user.emailVerified ? <p className="text-sm text-success">✔ Verified</p> : (
          <div className="flex flex-wrap items-center gap-3"><p className="text-sm text-muted">Not verified yet.</p><ResendVerification email={viewer.user.email} /></div>
        )}
      </Card>
      <Card title="Password"><ChangePassword /></Card>
      <Card title="Your data">
        <p className="text-[15px] text-muted">Download a copy of your profile, received messages, answers, notifications and consent choices (JSON).</p>
        <a href="/api/account/export" className="inline-flex h-12 items-center rounded-full bg-ink px-5 font-bold text-bg" download>Download my data</a>
      </Card>
      <Card title="Moderation & appeals" id="appeals">
        {history.actions.length === 0 ? <p className="text-sm text-muted">No moderation actions on your account. Keep being kind 💛</p> : (
          <ul className="space-y-2">
            {history.actions.map((a) => (
              <li key={a.id} className="rounded-2xl bg-surface-2 p-3 text-sm">
                <p className="font-bold">{ACTION_COPY[a.action] ?? a.action} <span className="font-normal text-muted">· {timeAgo(a.createdAt)}</span></p>
                <p className="text-muted">{a.reason}</p>
              </li>
            ))}
          </ul>
        )}
        {history.appeals.length ? (
          <ul className="space-y-1 text-sm">
            {history.appeals.map((a) => (
              <li key={a.id}>Appeal {timeAgo(a.createdAt)}: <strong>{a.status === "open" ? "under review" : a.status === "overturned" ? "accepted" : "decision upheld"}</strong>{a.decisionNote ? ` (${a.decisionNote})` : ""}</li>
            ))}
          </ul>
        ) : null}
        {latestAction && !openAppeal ? <AppealForm actionId={latestAction.id} /> : null}
        {openAppeal ? <p className="text-sm font-semibold">Your appeal is being reviewed by a person.</p> : null}
      </Card>
      <Card title="Delete account">
        <p className="text-[15px] text-muted">Messages you sent to others stay in their inboxes but are no longer linked to you in any way.</p>
        <DeleteAccount />
      </Card>
    </div>
  );
}
