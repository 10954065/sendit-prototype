import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { messages } from "@/server/db/schema";
import { deleteAnswer, saveAnswer } from "@/server/services/answers";
import { runRetention } from "@/server/services/account";
import { getInboxMessage, listInbox, unreadCount } from "@/server/services/inbox";
import { createReport } from "@/server/services/moderation";
import { getPublicReply, shareReply } from "@/server/services/reply-shares";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

const answer = { theme: "gradient", showCta: true, aiAssisted: false, visibility: "private" as const, body: "keeping this" };

async function expire(messageId: string) {
  await getDb().execute(sql`UPDATE messages SET expires_at = now() - interval '1 minute' WHERE id = ${messageId}`);
}

async function exists(messageId: string): Promise<boolean> {
  const row = await getDb().query.messages.findFirst({ where: eq(messages.id, messageId), columns: { id: true } });
  return Boolean(row);
}

describe("messages disappear after 48 hours", () => {
  it("gives every new message 48 hours", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    const item = await getInboxMessage(owner.id, messageId);
    const hours = (new Date(item.expiresAt!).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(47.9);
    expect(hours).toBeLessThanOrEqual(48);
  });

  it("hides an expired message everywhere the recipient or the public could see it", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    const { code } = await shareReply(owner.id, messageId);
    expect(await unreadCount(owner.id)).toBe(1);
    await expire(messageId);
    expect((await listInbox(owner.id, { filter: "all" })).items).toHaveLength(0);
    await expect(getInboxMessage(owner.id, messageId)).rejects.toMatchObject({ status: 404 });
    expect(await unreadCount(owner.id)).toBe(0);
    expect(await getPublicReply(code)).toBeNull();
    await expect(saveAnswer(owner.id, { ...answer, messageId })).rejects.toMatchObject({ status: 404 });
  });

  it("keeps a message once it has a reply, and restarts the clock if the reply is deleted", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    const a = await saveAnswer(owner.id, { ...answer, messageId });
    expect((await getInboxMessage(owner.id, messageId)).expiresAt).toBeNull();
    await deleteAnswer(owner.id, a.id);
    const after = await getInboxMessage(owner.id, messageId);
    const hours = (new Date(after.expiresAt!).getTime() - Date.now()) / 3_600_000;
    expect(hours).toBeGreaterThan(47.9);
  });

  it("the cleanup job deletes expired messages but keeps answered and reported ones", async () => {
    const owner = await createUser();
    const expired = (await send(owner, { body: "gone" })).messageId;
    const fresh = (await send(owner, { body: "still here" })).messageId;
    const answered = (await send(owner, { body: "answered" })).messageId;
    const reported = (await send(owner, { body: "reported" })).messageId;
    await saveAnswer(owner.id, { ...answer, messageId: answered });
    await createReport({ reporterId: owner.id, targetType: "message", targetId: reported, reason: "harassment", details: "" });
    await Promise.all([expire(expired), expire(reported)]);

    const res = await runRetention();

    expect(res.expired_messages).toBeGreaterThanOrEqual(1);
    expect(await exists(expired)).toBe(false);
    expect(await exists(fresh)).toBe(true);
    expect(await exists(answered)).toBe(true);
    expect(await exists(reported)).toBe(true);
  });
});
