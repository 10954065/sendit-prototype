import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";

export interface Overview {
  totalUsers: number;
  newUsers7d: number;
  dau: number;
  totalMessages: number;
  messages24h: number;
  totalAnswers: number;
  publicAnswers: number;
  totalShares: number;
  linkVisits7d: number;
  openReports: number;
  aiCalls24h: number;
  aiCost30dUsd: number;
}

const n = (v: unknown) => Number(v ?? 0);

export async function getOverview(): Promise<Overview> {
  const r = await getDb().execute(sql`
    SELECT
      (SELECT count(*) FROM profiles) AS total_users,
      (SELECT count(*) FROM profiles WHERE created_at > now() - interval '7 days') AS new_users_7d,
      (SELECT count(DISTINCT user_id) FROM sessions WHERE updated_at > now() - interval '1 day') AS dau,
      (SELECT count(*) FROM messages) AS total_messages,
      (SELECT count(*) FROM messages WHERE created_at > now() - interval '1 day') AS messages_24h,
      (SELECT count(*) FROM answers) AS total_answers,
      (SELECT count(*) FROM answers WHERE visibility = 'public') AS public_answers,
      (SELECT count(*) FROM answer_shares) AS total_shares,
      (SELECT count(*) FROM profile_visits WHERE created_at > now() - interval '7 days') AS link_visits_7d,
      (SELECT count(*) FROM reports WHERE status = 'open') AS open_reports,
      (SELECT count(*) FROM ai_usage_logs WHERE created_at > now() - interval '1 day') AS ai_calls_24h,
      (SELECT coalesce(sum(estimated_cost_usd), 0) FROM ai_usage_logs WHERE created_at > now() - interval '30 days') AS ai_cost_30d`);
  const row = (r.rows[0] ?? {}) as Record<string, unknown>;
  return {
    totalUsers: n(row.total_users), newUsers7d: n(row.new_users_7d), dau: n(row.dau), totalMessages: n(row.total_messages),
    messages24h: n(row.messages_24h), totalAnswers: n(row.total_answers), publicAnswers: n(row.public_answers),
    totalShares: n(row.total_shares), linkVisits7d: n(row.link_visits_7d), openReports: n(row.open_reports),
    aiCalls24h: n(row.ai_calls_24h), aiCost30dUsd: n(row.ai_cost_30d),
  };
}

export interface DailyPoint {
  day: string;
  signups: number;
  messages: number;
  answers: number;
  shares: number;
  visits: number;
  aiCalls: number;
}

/** Daily series, zero-filled. */
export async function getDailySeries(days = 30): Promise<DailyPoint[]> {
  const r = await getDb().execute(sql`
    WITH d AS (SELECT generate_series(date_trunc('day', now()) - make_interval(days => ${days - 1}), date_trunc('day', now()), interval '1 day') AS day)
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM profiles p WHERE date_trunc('day', p.created_at) = d.day) AS signups,
      (SELECT count(*) FROM messages m WHERE date_trunc('day', m.created_at) = d.day) AS messages,
      (SELECT count(*) FROM answers a WHERE date_trunc('day', a.created_at) = d.day) AS answers,
      (SELECT count(*) FROM answer_shares s WHERE date_trunc('day', s.created_at) = d.day) AS shares,
      (SELECT count(*) FROM profile_visits v WHERE date_trunc('day', v.created_at) = d.day) AS visits,
      (SELECT count(*) FROM ai_usage_logs l WHERE date_trunc('day', l.created_at) = d.day) AS ai_calls
    FROM d ORDER BY d.day`);
  return (r.rows as Record<string, unknown>[]).map((x) => ({
    day: String(x.day), signups: n(x.signups), messages: n(x.messages), answers: n(x.answers),
    shares: n(x.shares), visits: n(x.visits), aiCalls: n(x.ai_calls),
  }));
}

export async function getBreakdowns() {
  const db = getDb();
  const [channels, sources, aiByFeature, retention] = await Promise.all([
    db.execute(sql`SELECT channel, count(*)::int AS n FROM answer_shares WHERE created_at > now() - interval '30 days' GROUP BY channel ORDER BY n DESC`),
    db.execute(sql`SELECT coalesce(source, 'direct') AS source, count(*)::int AS n FROM referral_events WHERE event = 'link_visit' AND created_at > now() - interval '30 days' GROUP BY 1 ORDER BY n DESC LIMIT 10`),
    db.execute(sql`SELECT feature, status, count(*)::int AS n, coalesce(sum(prompt_tokens + completion_tokens), 0)::int AS tokens, coalesce(sum(estimated_cost_usd), 0)::float AS cost FROM ai_usage_logs WHERE created_at > now() - interval '30 days' GROUP BY feature, status ORDER BY feature`),
    db.execute(sql`
      SELECT
        count(*) FILTER (WHERE p.created_at BETWEEN now() - interval '37 days' AND now() - interval '7 days')::int AS cohort,
        count(*) FILTER (WHERE p.created_at BETWEEN now() - interval '37 days' AND now() - interval '7 days'
          AND EXISTS (SELECT 1 FROM sessions s WHERE s.user_id = p.user_id AND s.updated_at > now() - interval '7 days'))::int AS retained
      FROM profiles p`),
  ]);
  const ret = (retention.rows[0] ?? {}) as { cohort?: number; retained?: number };
  return {
    shareChannels: channels.rows as Array<{ channel: string; n: number }>,
    visitSources: sources.rows as Array<{ source: string; n: number }>,
    aiByFeature: aiByFeature.rows as Array<{ feature: string; status: string; n: number; tokens: number; cost: number }>,
    retention7d: { cohort: n(ret.cohort), retained: n(ret.retained) },
  };
}

export async function listAuditLogs(limit = 100) {
  const r = await getDb().execute(sql`
    SELECT a.id, a.action, a.target_type, a.target_id, a.justification, a.created_at, p.username AS actor
    FROM audit_logs a LEFT JOIN profiles p ON p.user_id = a.actor_id
    ORDER BY a.created_at DESC LIMIT ${limit}`);
  return r.rows as Array<{ id: string; action: string; target_type: string | null; target_id: string | null; justification: string | null; created_at: string; actor: string | null }>;
}
