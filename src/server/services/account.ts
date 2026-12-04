import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { answers, messageConsentRecords, messages, notifications, profiles, user } from "@/server/db/schema";
import { audit } from "./audit";

/** Data-subject export (GDPR / Ghana Data Protection Act 2012, Act 843). */
export async function exportAccountData(userId: string) {
  const db = getDb();
  const [u, profile, received, myAnswers, myNotifications, consents] = await Promise.all([
    db.query.user.findFirst({ where: eq(user.id, userId), columns: { id: true, name: true, email: true, emailVerified: true, createdAt: true } }),
    db.query.profiles.findFirst({ where: eq(profiles.userId, userId), columns: { avatar: false, referredBy: false, statusReason: false } }),
    db.select({ id: messages.id, body: messages.body, createdAt: messages.createdAt, readAt: messages.readAt, category: messages.category }).from(messages).where(eq(messages.recipientId, userId)).orderBy(desc(messages.createdAt)),
    db.select().from(answers).where(eq(answers.userId, userId)).orderBy(desc(answers.createdAt)),
    db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt)).limit(500),
    db.select({ messageId: messageConsentRecords.messageId, choice: messageConsentRecords.choice, version: messageConsentRecords.consentVersion, at: messageConsentRecords.consentedAt }).from(messageConsentRecords).where(eq(messageConsentRecords.senderUserId, userId)),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: u,
    profile,
    messagesReceived: received,
    answers: myAnswers,
    notifications: myNotifications,
    consentRecordsAsSender: consents,
    note: "Messages you sent to others belong to their inbox and are not included, except for your consent choices.",
  };
}

/**
 * Permanently removes the account. FK cascades remove the profile, inbox, answers,
 * notifications, sessions and consent records. Messages this user sent to others
 * stay in recipients' inboxes but lose any link to this account.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const db = getDb();
  await db.transaction(async (tx) => {
    await audit({ actorId: null, action: "account.delete", targetType: "user", targetId: userId }, tx);
    await tx.delete(user).where(eq(user.id, userId));
  });
}

/** Data-retention job (daily cron). Returns row counts for logging. */
export async function runRetention() {
  const r = await getDb().execute(sql`
    WITH
      rl AS (DELETE FROM rate_limit_buckets WHERE expires_at < now() RETURNING 1),
      ip AS (UPDATE message_private_senders SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < now() - interval '90 days' RETURNING 1),
      soft AS (DELETE FROM messages WHERE deleted_at IS NOT NULL AND deleted_at < now() - interval '30 days' RETURNING 1),
      -- Messages past their 48 hours (unanswered). Kept while moderators still need them:
      -- held/removed ones and any with an open report. Skips rows the "soft" step deletes.
      expired AS (
        DELETE FROM messages m
        WHERE m.expires_at < now() AND m.status = 'visible'
          AND (m.deleted_at IS NULL OR m.deleted_at >= now() - interval '30 days')
          AND NOT EXISTS (SELECT 1 FROM answers a WHERE a.message_id = m.id)
          AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.target_type = 'message' AND r.target_id = m.id::text AND r.status = 'open')
        RETURNING 1
      ),
      ai AS (DELETE FROM ai_usage_logs WHERE created_at < now() - interval '180 days' RETURNING 1),
      visits AS (DELETE FROM profile_visits WHERE created_at < now() - interval '400 days' RETURNING 1),
      notif AS (DELETE FROM notifications WHERE read_at IS NOT NULL AND created_at < now() - interval '180 days' RETURNING 1),
      ver AS (DELETE FROM verifications WHERE expires_at < now() RETURNING 1),
      sess AS (DELETE FROM sessions WHERE expires_at < now() RETURNING 1)
    SELECT (SELECT count(*) FROM rl)::int AS rate_limits, (SELECT count(*) FROM ip)::int AS ip_hashes_cleared,
      (SELECT count(*) FROM soft)::int AS deleted_messages, (SELECT count(*) FROM expired)::int AS expired_messages, (SELECT count(*) FROM ai)::int AS ai_logs,
      (SELECT count(*) FROM visits)::int AS visits, (SELECT count(*) FROM notif)::int AS notifications,
      (SELECT count(*) FROM ver)::int AS verifications, (SELECT count(*) FROM sess)::int AS sessions`);
  return (r.rows[0] ?? {}) as Record<string, number>;
}
