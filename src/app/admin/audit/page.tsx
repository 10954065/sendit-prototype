import { requirePageRole } from "@/server/auth/viewer";
import { listAuditLogs } from "@/server/services/analytics";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Audit log" };

export default async function AuditPage() {
  await requirePageRole(["admin"]);
  const rows = await listAuditLogs(200);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Audit log</h1>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-[1.25rem] border-2 border-line bg-surface p-3 text-sm">
            <p><strong className={r.action.startsWith("sender_identity") ? "text-danger" : ""}>{r.action}</strong> by {r.actor ? `@${r.actor}` : "system"} · <span className="text-muted">{timeAgo(r.created_at)}</span></p>
            {r.target_type ? <p className="break-all text-muted">{r.target_type}: {r.target_id}</p> : null}
            {r.justification ? <p className="mt-1">“{r.justification}”</p> : null}
          </li>
        ))}
        {rows.length === 0 ? <li className="rounded-[1.5rem] bg-surface-2 p-6 text-center text-muted">No entries yet.</li> : null}
      </ul>
    </div>
  );
}
