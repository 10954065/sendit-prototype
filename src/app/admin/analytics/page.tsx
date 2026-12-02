import { Bars, Stat } from "@/components/admin/stat";
import { requirePageRole } from "@/server/auth/viewer";
import { getBreakdowns, getDailySeries } from "@/server/services/analytics";

export const metadata = { title: "Analytics" };

function Breakdown({ title, rows }: { title: string; rows: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="rounded-[1.5rem] border-2 border-line bg-surface p-4">
      <h2 className="mb-3 font-bold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">No data yet.</p> : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="text-sm">
              <div className="flex justify-between"><span className="font-semibold">{r.label}</span><span className="tabular-nums">{r.value}</span></div>
              <div className="mt-1 h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full bg-coral" style={{ width: `${(r.value / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function AnalyticsPage() {
  // Each page enforces its own role: layouts can be skipped by partial RSC requests.
  await requirePageRole();
  const [series, b] = await Promise.all([getDailySeries(30), getBreakdowns()]);
  const retention = b.retention7d.cohort ? Math.round((b.retention7d.retained / b.retention7d.cohort) * 100) : 0;
  const pts = (k: "signups" | "messages" | "answers" | "shares" | "visits" | "aiCalls") => series.map((p) => ({ label: p.day.slice(5), value: p[k] }));
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Analytics <span className="text-base font-semibold text-muted">last 30 days</span></h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="7-day retention" value={`${retention}%`} hint={`${b.retention7d.retained}/${b.retention7d.cohort} users (joined 7 to 37 days ago)`} />
        <Stat label="Sign-ups" value={series.reduce((s, p) => s + p.signups, 0)} />
        <Stat label="Messages" value={series.reduce((s, p) => s + p.messages, 0)} />
        <Stat label="Shares" value={series.reduce((s, p) => s + p.shares, 0)} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Bars title="User acquisition" points={pts("signups")} color="var(--color-violet)" />
        <Bars title="Message engagement" points={pts("messages")} />
        <Bars title="Answers created" points={pts("answers")} color="#00A88F" />
        <Bars title="Social shares" points={pts("shares")} color="#2F7BFF" />
        <Bars title="Link visits (referrals)" points={pts("visits")} color="#E0A800" />
        <Bars title="AI usage" points={pts("aiCalls")} color="var(--color-ink)" />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Breakdown title="Share channels" rows={b.shareChannels.map((r) => ({ label: r.channel.replace("_", " "), value: r.n }))} />
        <Breakdown title="Link visit sources" rows={b.visitSources.map((r) => ({ label: r.source, value: r.n }))} />
        <Breakdown title="AI by feature / status" rows={b.aiByFeature.map((r) => ({ label: `${r.feature} · ${r.status} ($${r.cost.toFixed(4)})`, value: r.n }))} />
      </div>
    </div>
  );
}
