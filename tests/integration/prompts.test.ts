import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { messages } from "@/server/db/schema";
import { getInboxMessage, listInbox } from "@/server/services/inbox";
import { createPrompt, deletePrompt, findOpenPromptByCode, listPrompts, setPromptActive } from "@/server/services/prompts";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

describe("posts (prompts with their own reply link)", () => {
  it("tags replies with the post and lets the owner filter by it", async () => {
    const owner = await createUser("poster");
    const post = await createPrompt(owner.id, { text: "confession time 🤫 tell me your deepest secret", theme: "dark" });
    expect(post.code).toMatch(/^[a-z2-9]{7}$/);
    const found = await findOpenPromptByCode(post.code);
    expect(found).toMatchObject({ id: post.id, username: owner.username });

    const reply = await send(owner, { promptCode: post.code, body: "i still sleep with a teddy" });
    await send(owner, { body: "general message" });
    const msg = await getInboxMessage(owner.id, reply.messageId);
    expect(msg).toMatchObject({ promptId: post.id, promptText: "confession time 🤫 tell me your deepest secret" });

    const filtered = await listInbox(owner.id, { filter: "all", prompt: post.id });
    expect(filtered.items.map((i) => i.id)).toEqual([reply.messageId]);
    const [summary] = await listPrompts(owner.id);
    expect(summary).toMatchObject({ id: post.id, replies: 1, unread: 1, active: true });
  });

  it("rejects a post code that belongs to someone else", async () => {
    const owner = await createUser();
    const other = await createUser();
    const post = await createPrompt(other.id, { text: "whats up guys", theme: "gradient" });
    await expect(send(owner, { promptCode: post.code })).rejects.toMatchObject({ code: "post_not_found" });
  });

  it("closed posts stop taking replies; deleting keeps replies with their context", async () => {
    const owner = await createUser();
    const post = await createPrompt(owner.id, { text: "rate me 1-10", theme: "bold" });
    const reply = await send(owner, { promptCode: post.code });
    await setPromptActive(owner.id, post.id, false);
    expect(await findOpenPromptByCode(post.code)).toBeNull();
    await expect(send(owner, { promptCode: post.code })).rejects.toMatchObject({ status: 410, code: "post_closed" });
    await deletePrompt(owner.id, post.id);
    const row = await getDb().query.messages.findFirst({ where: eq(messages.id, reply.messageId) });
    expect(row).toMatchObject({ promptId: null, promptText: "rate me 1-10" });
  });

  it("only the owner can close or delete a post", async () => {
    const owner = await createUser();
    const intruder = await createUser();
    const post = await createPrompt(owner.id, { text: "ask me anything", theme: "gradient" });
    await expect(setPromptActive(intruder.id, post.id, false)).rejects.toMatchObject({ status: 404 });
    await expect(deletePrompt(intruder.id, post.id)).rejects.toMatchObject({ status: 404 });
    expect(await findOpenPromptByCode(post.code)).not.toBeNull();
  });
});
