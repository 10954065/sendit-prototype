import { AppealActions } from "@/components/admin/appeal-actions";
import { requirePageRole } from "@/server/auth/viewer";
import { listAppeals } from "@/server/services/moderation";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Appeals" };

export default async function AppealsPage() {
  const viewer = await requirePageRole();
  const rows = await listAppeals("open");
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Appeals</h1>
      {rows.length === 0 ? <p className="rounded-[1.5rem] bg-surface-2 p-6 text-center text-muted">No open appeals.</p> : (
        <ul className="space-y-3">
          {rows.map(({ appeal, username, profileStatus }) => (
            <li key={appeal.id} className="space-y-3 rounded-[1.5rem] border-2 border-line bg-surface p-4">
              <p className="font-bold">@{username} <span className="font-normal text-muted">· {profileStatus} · {timeAgo(appeal.createdAt)}</span></p>
              <p className="whitespace-pre-wrap">{appeal.message}</p>
              <AppealActions appealId={appeal.id} canResolve={viewer.role === "admin"} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
