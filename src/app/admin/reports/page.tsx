import Link from "next/link";
import { requirePageRole } from "@/server/auth/viewer";
import { listReports } from "@/server/services/moderation";
import { cn, timeAgo } from "@/lib/utils";

export const metadata = { title: "Reports" };

const STATUSES = ["open", "actioned", "dismissed"] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  // Each page enforces its own role: layouts can be skipped by partial RSC requests.
  await requirePageRole();
  const { status: raw } = await searchParams;
  const status = (STATUSES as readonly string[]).includes(raw ?? "") ? (raw as (typeof STATUSES)[number]) : "open";
  const reports = await listReports(status);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Reports</h1>
      <div className="flex gap-2">
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/reports?status=${s}`} className={cn("inline-flex h-10 items-center rounded-full border-2 px-4 text-sm font-bold capitalize", s === status ? "border-ink bg-ink text-bg" : "border-line")}>{s}</Link>
        ))}
      </div>
      {reports.length === 0 ? <p className="rounded-[1.5rem] bg-surface-2 p-6 text-center text-muted">Nothing here. 🎉</p> : (
        <ul className="space-y-2">
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/reports/${r.id}`} className="flex flex-col gap-1 rounded-[1.5rem] border-2 border-line bg-surface p-4 hover:border-ink/40 sm:flex-row sm:items-center sm:gap-4">
                <span className="flex items-center gap-2">
                  <span className="rounded-full bg-coral-soft px-2 py-0.5 text-xs font-extrabold uppercase">{r.reason.replace("_", " ")}</span>
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-bold">{r.targetType}</span>
                  {r.aiAssessment?.severity && r.aiAssessment.severity !== "none" ? <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-bg">AI: {r.aiAssessment.severity}</span> : null}
                  {!r.reporterId ? <span className="text-xs font-bold text-muted">auto</span> : null}
                </span>
                <span className="line-clamp-1 min-w-0 flex-1 text-sm">{r.contentSnapshot}</span>
                <span className="text-xs text-muted">{timeAgo(r.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
