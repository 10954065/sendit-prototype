import "server-only";
import { and, desc, eq, isNull, lt, sql } from "drizzle-orm";
import { getDb, type Database } from "@/server/db";
import { notificationPreferences, notifications } from "@/server/db/schema";

export type NotificationType = (typeof notifications.$inferInsert)["type"];

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
}

/**
 * Delivery channels. In-app is always on; Web Push is a future channel that
 * plugs in here (see docs/ARCHITECTURE.md → Notifications) without touching callers.
 */
export interface NotificationChannel {
  readonly name: string;
  deliver(input: NotificationInput, db: Pick<Database, "insert">): Promise<void>;
}

const inAppChannel: NotificationChannel = {
  name: "in_app",
  async deliver(input, db) {
    await db.insert(notifications).values({
      userId: input.userId,
      type: input.type,
      title: input.title.slice(0, 120),
      body: (input.body ?? "").slice(0, 280),
      href: input.href,
    });
  },
};

const channels: NotificationChannel[] = [inAppChannel];

/** Preference-gated types. Security/moderation/account notices are always delivered. */
async function allowed(userId: string, type: NotificationType, db: Database): Promise<boolean> {
  if (type !== "new_message" && type !== "answer_reaction") return true;
  const prefs = await db.query.notificationPreferences.findFirst({ where: eq(notificationPreferences.userId, userId) });
  if (!prefs) return true;
  return type === "new_message" ? prefs.newMessage : prefs.answerReactions;
}

export async function notify(input: NotificationInput, db: Database = getDb()): Promise<void> {
  if (!(await allowed(input.userId, input.type, db))) return;
  for (const channel of channels) await channel.deliver(input, db);
}

export async function listNotifications(userId: string, before?: Date, limit = 30) {
  return getDb()
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, userId), before ? lt(notifications.createdAt, before) : undefined))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row?.n ?? 0;
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await getDb()
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

export async function getNotificationPrefs(userId: string) {
  const db = getDb();
  const prefs = await db.query.notificationPreferences.findFirst({ where: eq(notificationPreferences.userId, userId) });
  return prefs ?? { userId, newMessage: true, answerReactions: true, productUpdates: false, pushEnabled: false, updatedAt: new Date() };
}

export async function updateNotificationPrefs(
  userId: string,
  patch: Partial<{ newMessage: boolean; answerReactions: boolean; productUpdates: boolean }>,
) {
  const [row] = await getDb()
    .insert(notificationPreferences)
    .values({ userId, ...patch })
    .onConflictDoUpdate({ target: notificationPreferences.userId, set: { ...patch, updatedAt: new Date() } })
    .returning();
  return row;
}
