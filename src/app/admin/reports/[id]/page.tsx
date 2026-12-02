import { notFound } from "next/navigation";
import { ResolveReportForm, SenderLookup } from "@/components/admin/report-tools";
import { requirePageRole } from "@/server/auth/viewer";
import { ApiError } from "@/server/errors";
import { getReport } from "@/server/services/moderation";
import { promptHasPhoto } from "@/server/services/post-photos";
import { timeAgo } from "@/lib/utils";

export const metadata = { title: "Report" };

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requirePageRole();
  const report = await getReport(id).catch((e: unknown) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const hasPhoto = report.targetType === "prompt" ? await promptHasPhoto(report.targetId) : false;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <h1 className="text-3xl font-extrabold">Report</h1>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-muted">Reason</dt><dd className="font-bold capitalize">{report.reason.replace("_", " ")}</dd></div>
          <div><dt className="text-muted">Target</dt><dd className="font-bold">{report.targetType}</dd></div>
          <div><dt className="text-muted">Status</dt><dd className="font-bold">{report.status}</dd></div>
          <div><dt className="text-muted">Filed</dt><dd className="font-bold">{timeAgo(report.createdAt)}{report.reporterId ? "" : " (auto)"}</dd></div>
        </dl>
        <section className="rounded-[1.5rem] border-2 border-ink bg-surface p-5">
          <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wider text-muted">Reported content</h2>
          <p className="whitespace-pre-wrap break-words text-lg font-semibold">{report.contentSnapshot}</p>
          {hasPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element -- moderator-only route, never cached
            <img src={`/api/admin/post-photo/${report.targetId}`} alt="Reported post photo" className="mt-3 max-h-96 rounded-xl border-2 border-ink object-contain" data-testid="report-photo" />
          ) : null}
          {report.details ? <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm"><strong>Reporter note:</strong> {report.details}</p> : null}
        </section>
        {report.aiAssessment ? (
          <section className="rounded-[1.5rem] border-2 border-line bg-surface p-5 text-sm">
            <h2 className="mb-1 font-bold">Automated assessment <span className="font-normal text-muted">(advisory only, {report.aiAssessment.model})</span></h2>
            <p>Severity: <strong>{report.aiAssessment.severity}</strong> · Categories: {report.aiAssessment.categories.join(", ") || "none"}</p>
          </section>
        ) : null}
        {report.resolutionNote ? <p className="text-sm">Resolution: {report.resolutionNote}</p> : null}
      </div>
      <aside className="space-y-4">
        {report.status === "open" ? <ResolveReportForm reportId={report.id} isAdmin={viewer.role === "admin"} hasOwner={Boolean(report.targetUserId)} /> : null}
        {viewer.role === "admin" && report.targetType === "message" ? <SenderLookup messageId={report.targetId} /> : null}
      </aside>
    </div>
  );
}
