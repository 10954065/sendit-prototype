import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { adminRoles, answers, auditLogs, messages, notifications, profiles, reports } from "@/server/db/schema";
import { getPublicAnswer, listPublicAnswers, react, recordShare, saveAnswer } from "@/server/services/answers";
import { createReport, lookupMessageSender, resolveReport, setUserStatus } from "@/server/services/moderation";
import { applyModerationVerdict } from "@/server/services/messages";
import { deleteAccount, exportAccountData, runRetention } from "@/server/services/account";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

const base = { theme: "gradient", showCta: true, aiAssisted: false };

describe("answers", () => {
  it("lets recipients answer only their own messages, and publish deliberately", async () => {
    const owner = await createUser();
    const other = await createUser();
    const { messageId } = await send(owner, { body: "fav food?" });
    await expect(saveAnswer(other.id, { ...base, messageId, body: "hijack", visibility: "public" })).rejects.toMatchObject({ status: 404 });
    const a = await saveAnswer(owner.id, { ...base, messageId, body: "waakye, obviously", visibility: "private" });
    expect(a.questionSnapshot).toBe("fav food?");
    expect(await getPublicAnswer(a.id, null)).toBeNull();
    const updated = await saveAnswer(owner.id, { ...base, messageId, body: "waakye, obviously", visibility: "public" });
    expect(updated.id).toBe(a.id);
    expect(updated.publishedAt).toBeInstanceOf(Date);
    const pub = await getPublicAnswer(a.id, null);
    expect(pub?.author.username).toBe(owner.username);
    expect(JSON.stringify(pub)).not.toMatch(/ipHash|senderUserId|email/);
    const feed = await listPublicAnswers({ viewerId: null });
    expect(feed.items.map((i) => i.id)).toContain(a.id);
  });

  it("hides public answers when the profile opts out or the account is suspended", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    const a = await saveAnswer(owner.id, { ...base, messageId, body: "x", visibility: "public" });
    await getDb().update(profiles).set({ showPublicAnswers: false }).where(eq(profiles.userId, owner.id));
    expect(await getPublicAnswer(a.id, null)).toBeNull();
    await getDb().update(profiles).set({ showPublicAnswers: true, status: "suspended" }).where(eq(profiles.userId, owner.id));
    expect(await getPublicAnswer(a.id, null)).toBeNull();
  });

  it("counts reactions, notifies the author once, and records shares", async () => {
    const owner = await createUser();
    const fan = await createUser("fan");
    const { messageId } = await send(owner);
    const a = await saveAnswer(owner.id, { ...base, messageId, body: "y", visibility: "public" });
    await react(fan.id, a.id, "fire");
    await react(fan.id, a.id, "love");
    const pub = await getPublicAnswer(a.id, fan.id);
    expect(pub?.reactions).toMatchObject({ love: 1, fire: 0 });
    expect(pub?.viewerReaction).toBe("love");
    const notes = await getDb().select().from(notifications).where(sql`${notifications.userId} = ${owner.id} AND ${notifications.type} = 'answer_reaction'`);
    expect(notes).toHaveLength(1);
    await recordShare({ userId: owner.id, target: "answer", channel: "whatsapp", answerId: a.id });
    const rows = (await getDb().execute(sql`SELECT count(*)::int AS n FROM answer_shares WHERE answer_id = ${a.id}`)).rows as Array<{ n: number }>;
    expect(rows[0]?.n).toBe(1);
  });
});

describe("reports & moderation", () => {
  it("only the recipient can report a message; resolution removes it and is audited", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const mod = await createUser("mod");
    await getDb().insert(adminRoles).values({ userId: mod.id, role: "moderator" });
    const { messageId } = await send(owner, { body: "mean message" });
    await expect(createReport({ reporterId: stranger.id, targetType: "message", targetId: messageId, reason: "harassment", details: "" })).rejects.toMatchObject({ status: 404 });
    await expect(createReport({ reporterId: null, targetType: "message", targetId: messageId, reason: "harassment", details: "" })).rejects.toMatchObject({ status: 403 });
    const r = await createReport({ reporterId: owner.id, targetType: "message", targetId: messageId, reason: "harassment", details: "pls" });
    const stored = await getDb().query.reports.findFirst({ where: eq(reports.id, r.id) });
    expect(stored?.contentSnapshot).toBe("mean message");
    await resolveReport({ id: mod.id, role: "moderator" }, r.id, { content: "remove", user: "none", note: "harassment" });
    const msg = await getDb().query.messages.findFirst({ where: eq(messages.id, messageId) });
    expect(msg?.status).toBe("removed");
    await expect(resolveReport({ id: mod.id, role: "moderator" }, r.id, { content: "remove", user: "none", note: "again" })).rejects.toMatchObject({ status: 409 });
    const audit = await getDb().select().from(auditLogs).where(eq(auditLogs.targetId, r.id));
    expect(audit.map((a) => a.action)).toContain("report.resolve");
  });

  it("moderators cannot ban; admins can, which revokes sessions", async () => {
    const offender = await createUser();
    const mod = await createUser("mod");
    const admin = await createUser("admin");
    await expect(setUserStatus({ id: mod.id, role: "moderator" }, offender.id, "ban", "spam")).rejects.toMatchObject({ status: 403 });
    await setUserStatus({ id: mod.id, role: "moderator" }, offender.id, "suspend", "spam");
    expect((await getDb().query.profiles.findFirst({ where: eq(profiles.userId, offender.id) }))?.status).toBe("suspended");
    await setUserStatus({ id: admin.id, role: "admin" }, offender.id, "ban", "repeat spam");
    expect((await getDb().query.profiles.findFirst({ where: eq(profiles.userId, offender.id) }))?.status).toBe("banned");
    await expect(setUserStatus({ id: admin.id, role: "admin" }, admin.id, "ban", "self")).rejects.toMatchObject({ status: 422 });
  });

  it("AI 'high' verdicts hold content for review; lower ones only categorise, with no account penalties", async () => {
    const owner = await createUser();
    const a = await send(owner);
    const b = await send(owner);
    await applyModerationVerdict(a.messageId, { severity: "low", categories: [], messageType: "compliment" });
    await applyModerationVerdict(b.messageId, { severity: "high", categories: ["threat"], messageType: "other" });
    const ma = await getDb().query.messages.findFirst({ where: eq(messages.id, a.messageId) });
    const mb = await getDb().query.messages.findFirst({ where: eq(messages.id, b.messageId) });
    expect(ma).toMatchObject({ status: "visible", category: "compliment", sensitive: false });
    expect(mb).toMatchObject({ status: "held", sensitive: true });
    expect((await getDb().query.profiles.findFirst({ where: eq(profiles.userId, owner.id) }))?.status).toBe("active");
  });

  it("sender lookup is admin-only, needs justification and is audit-logged", async () => {
    const owner = await createUser();
    const sender = await createUser("sender");
    const admin = await createUser("admin");
    const { messageId } = await send(owner, { senderUserId: sender.id });
    await expect(lookupMessageSender({ id: admin.id, role: "moderator" }, messageId, "x".repeat(30))).rejects.toMatchObject({ status: 403 });
    await expect(lookupMessageSender({ id: admin.id, role: "admin" }, messageId, "too short")).rejects.toMatchObject({ status: 422 });
    const res = await lookupMessageSender({ id: admin.id, role: "admin" }, messageId, "Credible threat reported to police, case 123");
    expect(res.account?.username).toBe(sender.username);
    expect(JSON.stringify(res)).not.toMatch(/ip|hash/i);
    const logs = await getDb().select().from(auditLogs).where(eq(auditLogs.targetId, messageId));
    expect(logs[0]).toMatchObject({ action: "sender_identity.lookup", actorId: admin.id });
  });
});

describe("account lifecycle", () => {
  it("exports own data and deletes the account with cascades", async () => {
    const owner = await createUser();
    const sender = await createUser("sender");
    const { messageId } = await send(owner);
    const sent = await send(sender, { senderUserId: owner.id });
    await saveAnswer(owner.id, { ...base, messageId, body: "z", visibility: "private" });
    const data = await exportAccountData(owner.id);
    expect(data.messagesReceived).toHaveLength(1);
    expect(data.answers).toHaveLength(1);
    expect(data.consentRecordsAsSender).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("password");
    await deleteAccount(owner.id);
    expect(await getDb().query.profiles.findFirst({ where: eq(profiles.userId, owner.id) })).toBeUndefined();
    expect(await getDb().query.answers.findFirst({ where: eq(answers.userId, owner.id) })).toBeUndefined();
    // A message the deleted user sent stays with the recipient, now unlinked.
    const priv = await getDb().execute(sql`SELECT sender_user_id FROM message_private_senders WHERE message_id = ${sent.messageId}`);
    expect((priv.rows[0] as { sender_user_id: string | null }).sender_user_id).toBeNull();
    const consent = await getDb().execute(sql`SELECT count(*)::int AS n FROM message_consent_records WHERE message_id = ${sent.messageId}`);
    expect((consent.rows[0] as { n: number }).n).toBe(0);
  });

  it("retention nulls IP hashes older than 90 days", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    await getDb().execute(sql`UPDATE message_private_senders SET created_at = now() - interval '91 days' WHERE message_id = ${messageId}`);
    const res = await runRetention();
    expect(res.ip_hashes_cleared).toBeGreaterThanOrEqual(1);
    const row = await getDb().execute(sql`SELECT ip_hash FROM message_private_senders WHERE message_id = ${messageId}`);
    expect((row.rows[0] as { ip_hash: string | null }).ip_hash).toBeNull();
  });
});
