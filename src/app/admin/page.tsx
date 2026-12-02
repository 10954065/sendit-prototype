import Link from "next/link";
import { requirePageRole } from "@/server/auth/viewer";
import { Bars, Stat } from "@/components/admin/stat";
import { getDailySeries, getOverview } from "@/server/services/analytics";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  // Each page enforces its own role: layouts can be skipped by partial RSC requests.
  await requirePageRole();
  const [o, series] = await Promise.all([getOverview(), getDailySeries(14)]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Overview</h1>
      {o.openReports > 0 ? (
        <Link href="/admin/reports" className="block rounded-[1.5rem] border-2 border-ink bg-coral p-4 font-bold text-[#16121F]">{o.openReports} open report{o.openReports === 1 ? "" : "s"} need review →</Link>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Users" value={o.totalUsers} hint={`+${o.newUsers7d} this week`} />
        <Stat label="Daily active" value={o.dau} hint="Sessions in last 24h" />
        <Stat label="Messages" value={o.totalMessages} hint={`${o.messages24h} in last 24h`} />
        <Stat label="Answers" value={o.totalAnswers} hint={`${o.publicAnswers} public`} />
        <Stat label="Shares" value={o.totalShares} />
        <Stat label="Link visits (7d)" value={o.linkVisits7d} />
        <Stat label="Open reports" value={o.openReports} />
        <Stat label="AI calls (24h)" value={o.aiCalls24h} hint={`$${o.aiCost30dUsd.toFixed(2)} est. last 30d`} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Bars title="Sign-ups (14d)" points={series.map((p) => ({ label: p.day.slice(5), value: p.signups }))} color="var(--color-violet)" />
        <Bars title="Messages (14d)" points={series.map((p) => ({ label: p.day.slice(5), value: p.messages }))} />
      </div>
    </div>
  );
}
