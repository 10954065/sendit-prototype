import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { ApiError } from "@/server/errors";

export interface RateLimitRule {
  /** Logical bucket, e.g. "send:ip". */
  name: string;
  limit: number;
  windowSeconds: number;
}

export function windowStartFor(now: number, windowSeconds: number): Date {
  const ms = windowSeconds * 1000;
  return new Date(Math.floor(now / ms) * ms);
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  retryAfterSeconds: number;
}

/** Fixed-window counter stored in Postgres (atomic upsert), shared by all instances. */
export async function hit(rule: RateLimitRule, subject: string, now = Date.now()): Promise<RateLimitResult> {
  const start = windowStartFor(now, rule.windowSeconds);
  const expires = new Date(start.getTime() + rule.windowSeconds * 1000);
  const key = `${rule.name}:${subject}`.slice(0, 160);
  const result = await getDb().execute<{ count: number }>(sql`
    INSERT INTO rate_limit_buckets (key, window_start, count, expires_at)
    VALUES (${key}, ${start.toISOString()}, 1, ${expires.toISOString()})
    ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limit_buckets.count + 1
    RETURNING count`);
  const count = Number(result.rows[0]?.count ?? 1);
  return {
    allowed: count <= rule.limit,
    count,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil((expires.getTime() - now) / 1000)),
  };
}

export async function enforce(rule: RateLimitRule, subject: string, message?: string): Promise<void> {
  const r = await hit(rule, subject);
  if (!r.allowed) {
    throw new ApiError(
      429,
      "rate_limited",
      message ?? "You're going a little fast. Please wait a moment and try again.",
      { retryAfterSeconds: r.retryAfterSeconds },
      { "Retry-After": String(r.retryAfterSeconds) },
    );
  }
}

export interface LimitCheck {
  rule: RateLimitRule;
  subject: string;
  /** Shown to the user when this check fails. */
  message?: string;
}

/**
 * Counts several limits in one database round trip (one multi-row upsert) and throws on
 * the first one exceeded, in the order given. Every check is counted even if an earlier one
 * fails, which only makes the limits slightly stricter.
 */
export async function enforceAll(checks: LimitCheck[], now = Date.now()): Promise<void> {
  if (checks.length === 0) return;
  const rows = checks.map((c) => {
    const start = windowStartFor(now, c.rule.windowSeconds);
    const expires = new Date(start.getTime() + c.rule.windowSeconds * 1000);
    return { ...c, key: `${c.rule.name}:${c.subject}`.slice(0, 160), start, expires };
  });
  const values = sql.join(
    rows.map((r) => sql`(${r.key}, ${r.start.toISOString()}, 1, ${r.expires.toISOString()})`),
    sql`, `,
  );
  const result = await getDb().execute<{ key: string; count: number }>(sql`
    INSERT INTO rate_limit_buckets (key, window_start, count, expires_at)
    VALUES ${values}
    ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limit_buckets.count + 1
    RETURNING key, count`);
  const counts = new Map(result.rows.map((r) => [r.key, Number(r.count)]));
  for (const r of rows) {
    if ((counts.get(r.key) ?? 1) <= r.rule.limit) continue;
    const retryAfterSeconds = Math.max(1, Math.ceil((r.expires.getTime() - now) / 1000));
    throw new ApiError(
      429,
      "rate_limited",
      r.message ?? "You're going a little fast. Please wait a moment and try again.",
      { retryAfterSeconds },
      { "Retry-After": String(retryAfterSeconds) },
    );
  }
}

export const RULES = {
  // Senders without a device cookie (bots, cookie blockers): strict limits per network address.
  sendPerIp: { name: "send:ip", limit: 20, windowSeconds: 3600 },
  sendPerIpBurst: { name: "send:ip:burst", limit: 4, windowSeconds: 60 },
  sendPerRecipientIp: { name: "send:rcpt-ip", limit: 8, windowSeconds: 3600 },
  // Senders with a device cookie: the same strict limits per phone...
  sendPerDevice: { name: "send:dev", limit: 20, windowSeconds: 3600 },
  sendPerDeviceBurst: { name: "send:dev:burst", limit: 4, windowSeconds: 60 },
  sendPerRecipientDevice: { name: "send:rcpt-dev", limit: 8, windowSeconds: 3600 },
  // ...and, for everyone, a much higher backstop per network address. Many people share one
  // address (school Wi-Fi, mobile carrier NAT), so this only stops floods, not a busy campus.
  sendPerSharedIp: { name: "send:ip:shared", limit: 600, windowSeconds: 3600 },
  sendPerSharedIpBurst: { name: "send:ip:shared:burst", limit: 60, windowSeconds: 60 },
  sendPerRecipientSharedIp: { name: "send:rcpt-ip:shared", limit: 40, windowSeconds: 3600 },
  sendPerUser: { name: "send:user", limit: 40, windowSeconds: 3600 },
  aiPerUser: { name: "ai:user", limit: 30, windowSeconds: 3600 },
  aiGlobalPerMinute: { name: "ai:global", limit: 200, windowSeconds: 60 },
  reportsPerUser: { name: "report:user", limit: 20, windowSeconds: 3600 },
  reportsPerIp: { name: "report:ip", limit: 10, windowSeconds: 3600 },
  usernameCheck: { name: "username:ip", limit: 60, windowSeconds: 60 },
  avatarUpload: { name: "avatar:user", limit: 10, windowSeconds: 3600 },
  postPhotoUpload: { name: "post-photo:user", limit: 30, windowSeconds: 3600 },
  shareEvents: { name: "share:ip", limit: 120, windowSeconds: 3600 },
  replyShare: { name: "reply-share:user", limit: 60, windowSeconds: 3600 },
  exportData: { name: "export:user", limit: 5, windowSeconds: 3600 },
} satisfies Record<string, RateLimitRule>;

/** Allows ops/tests to scale every limit (e.g. RATE_LIMIT_MULTIPLIER=50 for load tests). */
export function scaled(rule: RateLimitRule): RateLimitRule {
  const m = Number(process.env.RATE_LIMIT_MULTIPLIER ?? 1);
  return Number.isFinite(m) && m > 0 ? { ...rule, limit: Math.ceil(rule.limit * m) } : rule;
}
