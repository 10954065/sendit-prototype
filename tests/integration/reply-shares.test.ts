import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { answers, messages } from "@/server/db/schema";
import { saveAnswer } from "@/server/services/answers";
import { createReport } from "@/server/services/moderation";
import { createPrompt, setPromptActive } from "@/server/services/prompts";
import { getPublicReply, shareReply, unshareReply } from "@/server/services/reply-shares";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

describe("public reply links (/r/[code])", () => {
  it("shares a reply with a stable link that shows the reply and its post, never the sender", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "confession time 🤫", theme: "romantic" });
    const { messageId } = await send(owner, { body: "i still sleep with a teddy 🧸", promptCode: post.code });

    const first = await shareReply(owner.id, messageId);
    const again = await shareReply(owner.id, messageId);
    expect(first.code).toMatch(/^[a-z0-9]{8}$/);
    expect(again.code).toBe(first.code);

    const pub = await getPublicReply(first.code.toUpperCase());
    expect(pub).toMatchObject({ code: first.code, body: "i still sleep with a teddy 🧸", prompt: "confession time 🤫", promptCode: post.code, username: owner.username });
    expect(JSON.stringify(pub)).not.toMatch(/ip|sender/i);

    // A closed post still shows the question, but no longer invites answers to it.
    await setPromptActive(owner.id, post.id, false);
    expect((await getPublicReply(first.code))?.promptCode).toBeNull();
  });

  it("shares the whole conversation (post → reply → your answer) only when asked to", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "tell me something", theme: "gradient" });
    const { messageId } = await send(owner, { body: "dubai i twisted my leg", promptCode: post.code });
    const answer = { theme: "gradient", showCta: true, aiAssisted: false, visibility: "private" as const, body: "oops that's bad, have you been to the doctor?" };
    const saved = await saveAnswer(owner.id, { ...answer, messageId });

    // Sharing just the reply never reveals the answer, even though one exists.
    const { code } = await shareReply(owner.id, messageId);
    expect((await getPublicReply(code))?.answer).toBeNull();

    // Sharing the conversation keeps the same link and adds the answer.
    const again = await shareReply(owner.id, messageId, { withAnswer: true });
    expect(again.code).toBe(code);
    expect(await getPublicReply(code)).toMatchObject({ prompt: "tell me something", body: "dubai i twisted my leg", answer: answer.body });

    // A removed answer disappears; turning the link off forgets the choice.
    await getDb().update(answers).set({ status: "removed" }).where(eq(answers.id, saved.id));
    expect((await getPublicReply(code))?.answer).toBeNull();
    await getDb().update(answers).set({ status: "visible" }).where(eq(answers.id, saved.id));
    await unshareReply(owner.id, messageId);
    const fresh = await shareReply(owner.id, messageId);
    expect((await getPublicReply(fresh.code))?.answer).toBeNull();
  });

  it("only the recipient can share or unshare, and turning it off kills the link", async () => {
    const owner = await createUser();
    const stranger = await createUser();
    const { messageId } = await send(owner);
    await expect(shareReply(stranger.id, messageId)).rejects.toMatchObject({ status: 404 });
    const { code } = await shareReply(owner.id, messageId);
    await expect(unshareReply(stranger.id, messageId)).rejects.toMatchObject({ status: 404 });
    expect(await getPublicReply(code)).not.toBeNull();
    await unshareReply(owner.id, messageId);
    expect(await getPublicReply(code)).toBeNull();
    // Sharing again later issues a fresh link; the old one stays dead.
    const next = await shareReply(owner.id, messageId);
    expect(next.code).not.toBe(code);
    expect(await getPublicReply(code)).toBeNull();
  });

  it("refuses flagged messages and hides shared ones once removed or deleted", async () => {
    const owner = await createUser();
    const flagged = await send(owner);
    await getDb().update(messages).set({ sensitive: true }).where(eq(messages.id, flagged.messageId));
    await expect(shareReply(owner.id, flagged.messageId)).rejects.toMatchObject({ status: 409 });

    const removed = await send(owner);
    const r1 = await shareReply(owner.id, removed.messageId);
    await getDb().update(messages).set({ status: "removed" }).where(eq(messages.id, removed.messageId));
    expect(await getPublicReply(r1.code)).toBeNull();

    const deleted = await send(owner);
    const r2 = await shareReply(owner.id, deleted.messageId);
    await getDb().update(messages).set({ deletedAt: new Date() }).where(eq(messages.id, deleted.messageId));
    expect(await getPublicReply(r2.code)).toBeNull();

    expect(await getPublicReply("nope")).toBeNull();
    expect(await getPublicReply("../../etc")).toBeNull();
  });

  it("anyone can report a publicly shared reply; private ones stay reportable only by the recipient", async () => {
    const owner = await createUser();
    const viewer = await createUser();
    const { messageId } = await send(owner, { body: "public now" });
    await expect(createReport({ reporterId: viewer.id, targetType: "message", targetId: messageId, reason: "harassment", details: "" })).rejects.toMatchObject({ status: 404 });

    await shareReply(owner.id, messageId);
    const byViewer = await createReport({ reporterId: viewer.id, targetType: "message", targetId: messageId, reason: "harassment", details: "" });
    expect(byViewer.snapshot).toContain("public now");
    const signedOut = await createReport({ reporterId: null, targetType: "message", targetId: messageId, reason: "bullying", details: "" });
    expect(signedOut.id).toBeTruthy();
    // The recipient can still report their own inbox message.
    expect((await createReport({ reporterId: owner.id, targetType: "message", targetId: messageId, reason: "harassment", details: "" })).id).toBeTruthy();
  });
});
