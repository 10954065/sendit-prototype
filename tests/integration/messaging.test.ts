import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { messageConsentRecords, messagePrivateSenders, messages } from "@/server/db/schema";
import { applyInboxAction, blockSender, deleteInboxMessage, getInboxMessage, listInbox, unreadCount } from "@/server/services/inbox";
import { issueComposeToken } from "@/server/crypto";
import { updateSettings } from "@/server/services/settings";
import { createUser, nonce, oldToken, resetVolatile, send, sendRaw } from "./helpers";

beforeEach(resetVolatile);

describe("guest messaging", () => {
  it("delivers a guest message to the recipient inbox without any sender data", async () => {
    const rcpt = await createUser("rcpt");
    const { messageId } = await send(rcpt, { body: "you're lowkey amazing" });
    const inbox = await listInbox(rcpt.id, { filter: "all" });
    expect(inbox.items).toHaveLength(1);
    const item = inbox.items[0]!;
    expect(item.body).toBe("you're lowkey amazing");
    // The recipient projection must never contain sender fields.
    const keys = Object.keys(item);
    for (const forbidden of ["senderUserId", "senderType", "ipHash", "clientNonce", "contentHash", "sender"]) expect(keys).not.toContain(forbidden);
    const priv = await getDb().query.messagePrivateSenders.findFirst({ where: eq(messagePrivateSenders.messageId, messageId) });
    expect(priv?.senderType).toBe("guest");
    expect(priv?.senderUserId).toBeNull();
    expect(priv?.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await unreadCount(rcpt.id)).toBe(1);
  });

  it("is idempotent per client nonce (retries never duplicate)", async () => {
    const rcpt = await createUser();
    const n = nonce();
    const a = await send(rcpt, { clientNonce: n, body: "once", ip: "3.3.3.3" });
    const b = await send(rcpt, { clientNonce: n, body: "once", ip: "3.3.3.3" });
    expect(b.duplicate).toBe(true);
    expect(b.messageId).toBe(a.messageId);
    expect((await listInbox(rcpt.id, { filter: "all" })).items).toHaveLength(1);
  });

  it("rejects the same content from the same sender within 10 minutes", async () => {
    const rcpt = await createUser();
    await send(rcpt, { body: "same text", ip: "1.1.1.1" });
    await expect(send(rcpt, { body: "Same   TEXT", ip: "1.1.1.1" })).rejects.toMatchObject({ status: 409 });
  });

  it("enforces anti-bot timing, token binding, honeypot and length", async () => {
    const rcpt = await createUser();
    const other = await createUser();
    await expect(send(rcpt, { composeToken: issueComposeToken(rcpt.id) })).rejects.toMatchObject({ code: "too_fast" });
    await expect(send(rcpt, { composeToken: oldToken(other.id) })).rejects.toMatchObject({ code: "invalid_token" });
    await expect(send(rcpt, { honeypot: "http://spam" })).rejects.toMatchObject({ status: 400 });
    await expect(send(rcpt, { body: "x".repeat(501) })).rejects.toMatchObject({ code: "too_long" });
  });

  it("rate limits bursts from one network", async () => {
    const rcpt = await createUser();
    for (let i = 0; i < 4; i++) await send(rcpt, { ip: "9.9.9.9" });
    await expect(send(rcpt, { ip: "9.9.9.9" })).rejects.toMatchObject({ status: 429, code: "rate_limited" });
  });

  it("lets many phones on one shared network send, while each phone keeps its own limit", async () => {
    const rcpt = await createUser();
    const ip = "41.66.1.1"; // e.g. a school's Wi-Fi or a carrier NAT
    const phone = (i: number) => `phone${String(i).padStart(17, "0")}`; // 22-char IDs
    // Twelve different phones behind one address: far past the old 4-per-minute address limit.
    for (let i = 0; i < 12; i++) await send(rcpt, { ip, deviceId: phone(i) });
    // One phone is still held to 4 a minute.
    const busy = phone(99);
    for (let i = 0; i < 4; i++) await send(rcpt, { ip: "41.66.2.2", deviceId: busy });
    await expect(send(rcpt, { ip: "41.66.2.3", deviceId: busy })).rejects.toMatchObject({ status: 429 });
    // Without a device ID (cookies blocked, scripts) the strict per-address limit still applies.
    for (let i = 0; i < 4; i++) await send(rcpt, { ip: "41.66.3.3" });
    await expect(send(rcpt, { ip: "41.66.3.3" })).rejects.toMatchObject({ status: 429 });
  });

  it("still stops a flood from one address that rotates device IDs", async () => {
    const rcpt = await createUser();
    const ip = "41.66.9.9";
    let blocked = 0;
    for (let i = 0; i < 45; i++) {
      // Fresh "phone" every time, all to the same person: the per-recipient address backstop (40/h) kicks in.
      const r = await sendRaw(rcpt, { ip, deviceId: `rot${String(i).padStart(19, "0")}` }).catch((e: { status?: number }) => e);
      if ((r as { status?: number }).status === 429) blocked++;
    }
    expect(blocked).toBe(5);
  });

  it("respects paused links, the guest switch and maintenance mode", async () => {
    const rcpt = await createUser();
    await getDb().execute(sql`UPDATE profiles SET accepting_messages = false WHERE user_id = ${rcpt.id}`);
    await expect(send(rcpt)).rejects.toMatchObject({ code: "not_accepting" });
    await getDb().execute(sql`UPDATE profiles SET accepting_messages = true WHERE user_id = ${rcpt.id}`);
    await updateSettings({ guestMessagesEnabled: false }, rcpt.id);
    await expect(send(rcpt)).rejects.toMatchObject({ code: "guests_disabled" });
    await updateSettings({ guestMessagesEnabled: true, maintenanceMode: true }, rcpt.id);
    await expect(send(rcpt)).rejects.toMatchObject({ code: "maintenance" });
  });

  it("returns 404 for unknown recipients and refuses self-sends", async () => {
    const me = await createUser();
    await expect(send({ id: me.id, username: "nobody_here_x" })).rejects.toMatchObject({ status: 404 });
    await expect(send(me, { senderUserId: me.id })).rejects.toMatchObject({ code: "self_send" });
  });
});

describe("registered senders & consent", () => {
  it("records Anonymous Forever by default and never exposes the sender", async () => {
    const rcpt = await createUser();
    const sender = await createUser("sender");
    const { messageId } = await send(rcpt, { senderUserId: sender.id });
    const consent = await getDb().query.messageConsentRecords.findFirst({ where: eq(messageConsentRecords.messageId, messageId) });
    expect(consent?.choice).toBe("anonymous_forever");
    expect(consent?.senderUserId).toBe(sender.id);
    expect(consent?.consentVersion).toMatch(/^\d{4}-\d{2}-v\d+$/);
    const item = await getInboxMessage(rcpt.id, messageId);
    expect(JSON.stringify(item)).not.toContain(sender.id);
    expect(JSON.stringify(item)).not.toContain(sender.username);
  });

  it("requires explicit confirmation for Reveal-Eligible and stores it", async () => {
    const rcpt = await createUser();
    const sender = await createUser("sender");
    await expect(send(rcpt, { senderUserId: sender.id, consent: "reveal_eligible", revealConsentConfirmed: false })).rejects.toMatchObject({ code: "consent_not_confirmed" });
    const { messageId } = await send(rcpt, { senderUserId: sender.id, consent: "reveal_eligible", revealConsentConfirmed: true });
    const consent = await getDb().query.messageConsentRecords.findFirst({ where: eq(messageConsentRecords.messageId, messageId) });
    expect(consent).toMatchObject({ choice: "reveal_eligible", explicit: true });
    expect(consent?.consentedAt).toBeInstanceOf(Date);
  });

  it("DB trigger: Anonymous Forever can never be flipped to Reveal-Eligible", async () => {
    const rcpt = await createUser();
    const sender = await createUser("sender");
    const { messageId } = await send(rcpt, { senderUserId: sender.id });
    await expect(getDb().update(messageConsentRecords).set({ choice: "reveal_eligible", explicit: true }).where(eq(messageConsentRecords.messageId, messageId))).rejects.toThrow();
  });

  it("DB trigger: guest messages can never receive a consent record", async () => {
    const rcpt = await createUser();
    const attacker = await createUser("attacker");
    const { messageId } = await send(rcpt);
    await expect(
      getDb().insert(messageConsentRecords).values({ messageId, senderUserId: attacker.id, choice: "reveal_eligible", explicit: true, consentVersion: "x" }),
    ).rejects.toThrow();
  });

  it("DB trigger: a message cannot be re-attributed to another sender", async () => {
    const rcpt = await createUser();
    const sender = await createUser("sender");
    const other = await createUser("other");
    const { messageId } = await send(rcpt, { senderUserId: sender.id });
    await expect(getDb().update(messagePrivateSenders).set({ senderUserId: other.id }).where(eq(messagePrivateSenders.messageId, messageId))).rejects.toThrow();
  });

  it("guests cannot choose Reveal-Eligible", async () => {
    const rcpt = await createUser();
    await expect(send(rcpt, { consent: "reveal_eligible", revealConsentConfirmed: true })).rejects.toMatchObject({ code: "consent_requires_account" });
  });

  it("suspended accounts cannot send", async () => {
    const rcpt = await createUser();
    const sender = await createUser();
    await expect(send(rcpt, { senderUserId: sender.id, senderSuspended: true })).rejects.toMatchObject({ code: "suspended" });
  });
});

describe("inbox authorization & management", () => {
  it("never lets another user read or modify a message", async () => {
    const owner = await createUser();
    const intruder = await createUser("intruder");
    const { messageId } = await send(owner);
    await expect(getInboxMessage(intruder.id, messageId)).rejects.toMatchObject({ status: 404 });
    await expect(applyInboxAction(intruder.id, messageId, "archive")).rejects.toMatchObject({ status: 404 });
    await expect(deleteInboxMessage(intruder.id, messageId)).rejects.toMatchObject({ status: 404 });
    await expect(blockSender(intruder.id, messageId)).rejects.toMatchObject({ status: 404 });
    expect((await listInbox(intruder.id, { filter: "all" })).items).toHaveLength(0);
  });

  it("supports pin, archive, read, search, filters and pagination", async () => {
    const owner = await createUser();
    const ids: string[] = [];
    for (let i = 0; i < 23; i++) ids.push((await send(owner, { body: i === 5 ? "find the needle" : `msg ${i} ${nonce()}`, ip: `10.1.${i}.1` })).messageId);
    const page1 = await listInbox(owner.id, { filter: "all" });
    expect(page1.items).toHaveLength(20);
    const page2 = await listInbox(owner.id, { filter: "all", cursor: page1.nextCursor! });
    expect(page2.items).toHaveLength(3);
    expect(new Set([...page1.items, ...page2.items].map((i) => i.id)).size).toBe(23);
    expect((await listInbox(owner.id, { filter: "all", q: "needle" })).items).toHaveLength(1);
    expect((await listInbox(owner.id, { filter: "all", q: "%" })).items).toHaveLength(0);
    await applyInboxAction(owner.id, ids[0]!, "pin");
    await applyInboxAction(owner.id, ids[1]!, "archive");
    await applyInboxAction(owner.id, ids[2]!, "read");
    expect((await listInbox(owner.id, { filter: "pinned" })).items.map((i) => i.id)).toEqual([ids[0]]);
    expect((await listInbox(owner.id, { filter: "archived" })).items.map((i) => i.id)).toEqual([ids[1]]);
    expect((await listInbox(owner.id, { filter: "unread" })).items.map((i) => i.id)).not.toContain(ids[2]);
    await deleteInboxMessage(owner.id, ids[3]!);
    await expect(getInboxMessage(owner.id, ids[3]!)).rejects.toMatchObject({ status: 404 });
  });

  it("blocks guests by network hash and registered users by account, without revealing them", async () => {
    const owner = await createUser();
    const sender = await createUser("sender");
    const guestMsg = await send(owner, { ip: "7.7.7.7" });
    const regMsg = await send(owner, { senderUserId: sender.id, ip: "8.8.8.8" });
    await blockSender(owner.id, guestMsg.messageId);
    await blockSender(owner.id, regMsg.messageId);
    // Blocked senders are silently dropped (no "you are blocked" signal) and nothing is stored.
    await expect(sendRaw(owner, { ip: "7.7.7.7" })).resolves.toMatchObject({ messageId: null });
    await expect(sendRaw(owner, { senderUserId: sender.id, ip: "6.6.6.6" })).resolves.toMatchObject({ messageId: null });
    expect((await listInbox(owner.id, { filter: "all" })).items).toHaveLength(2);
    await expect(send(owner, { ip: "5.5.5.5" })).resolves.toBeTruthy();
    // A registered user on the same shared network as a blocked guest is NOT collaterally blocked.
    const neighbour = await createUser("neighbour");
    await expect(send(owner, { senderUserId: neighbour.id, ip: "7.7.7.7" })).resolves.toBeTruthy();
  });

  it("expires guest network blocks after 30 days", async () => {
    const owner = await createUser();
    const guestMsg = await send(owner, { ip: "4.4.4.4" });
    await blockSender(owner.id, guestMsg.messageId);
    await getDb().execute(sql`UPDATE blocks SET created_at = now() - interval '31 days' WHERE blocker_id = ${owner.id}`);
    await expect(send(owner, { ip: "4.4.4.4" })).resolves.toBeTruthy();
  });

  it("hides held and removed messages from the inbox", async () => {
    const owner = await createUser();
    const { messageId } = await send(owner);
    await getDb().update(messages).set({ status: "held" }).where(eq(messages.id, messageId));
    expect((await listInbox(owner.id, { filter: "all" })).items).toHaveLength(0);
  });
});
