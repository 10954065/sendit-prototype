import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { getDb } from "@/server/db";
import { adminRoles, messages, profiles, reports } from "@/server/db/schema";
import { resetServerEnvCache } from "@/server/env";
import { getBreakdowns, getDailySeries, getOverview, listAuditLogs } from "@/server/services/analytics";
import { createAppeal, createReport, listAppeals, listReports, listUserModerationHistory, resolveAppeal, searchUsers, setUserStatus } from "@/server/services/moderation";
import { assessReport, moderateDeliveredMessage } from "@/server/services/moderation-pipeline";
import { getNotificationPrefs, listNotifications, markAllNotificationsRead, notify, unreadNotificationCount, updateNotificationPrefs } from "@/server/services/notifications";
import {
  findActiveProfileByUsername, getActiveLink, getAvatar, isUsernameAvailable, profileStats, recordProfileVisit,
  regenerateLink, removeAvatar, resolveLinkCode, setAvatar, toPublicProfile, updateProfile,
} from "@/server/services/profiles";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

describe("profiles & links", () => {
  it("updates profiles, enforces username uniqueness and resolves revocable short links", async () => {
    const a = await createUser("alpha");
    const b = await createUser("beta");
    expect(await isUsernameAvailable(a.username)).toBe(false);
    expect(await isUsernameAvailable(a.username, a.id)).toBe(true);
    expect(await isUsernameAvailable("admin")).toBe(false);
    await expect(updateProfile(b.id, { username: a.username })).rejects.toMatchObject({ code: "username_taken" });
    const updated = await updateProfile(b.id, { bio: "hey", prompt: "ask me 👀", acceptingMessages: false });
    expect(toPublicProfile(updated)).toMatchObject({ bio: "hey", prompt: "ask me 👀", acceptingMessages: false, avatarUrl: null });

    const first = await getActiveLink(a.id);
    expect(await resolveLinkCode(first!.code)).toBe(a.username);
    const next = await regenerateLink(a.id);
    expect(await resolveLinkCode(first!.code)).toBeNull();
    expect(await resolveLinkCode(next.code)).toBe(a.username);
    expect(await resolveLinkCode("BAD!")).toBeNull();
    await getDb().update(profiles).set({ status: "suspended" }).where(eq(profiles.userId, a.id));
    expect(await findActiveProfileByUsername(a.username)).toBeNull();
    expect(await resolveLinkCode(next.code)).toBeNull();
  });

  it("re-encodes avatars to WebP and rejects non-images and oversize files", async () => {
    const u = await createUser();
    const png = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#FF5B37" } }).png().toBuffer();
    const url = await setAvatar(u.id, new Uint8Array(png));
    expect(url).toMatch(new RegExp(`/api/avatar/${u.id}\\?v=\\d+`));
    const stored = await getAvatar(u.id);
    expect(stored?.mime).toBe("image/webp");
    expect((await sharp(stored!.bytes).metadata()).width).toBe(256);
    await expect(setAvatar(u.id, new TextEncoder().encode("<svg/>"))).rejects.toMatchObject({ status: 415 });
    await expect(setAvatar(u.id, new Uint8Array(400 * 1024))).rejects.toMatchObject({ status: 413 });
    await expect(setAvatar(u.id, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]))).rejects.toMatchObject({ status: 415 });
    await removeAvatar(u.id);
    expect(await getAvatar(u.id)).toBeNull();
  });

  it("counts visits with privacy-preserving hashes", async () => {
    const u = await createUser();
    await recordProfileVisit({ profileUserId: u.id, page: "send", ip: "41.1.1.1", userAgent: "ua", source: "WhatsApp" });
    await recordProfileVisit({ profileUserId: u.id, page: "profile", ip: "41.1.1.1", userAgent: "ua", source: "<x>" });
    const rows = await getDb().execute<{ visitor_hash: string; source: string | null }>(sql`SELECT visitor_hash, source FROM profile_visits WHERE profile_user_id = ${u.id}`);
    expect(rows.rows.map((r) => r.source).sort()).toEqual(["whatsapp", null].sort());
    expect(rows.rows[0]!.visitor_hash).not.toContain("41.1.1.1");
    expect((await profileStats(u.id)).visits7d).toBe(2);
  });
});

describe("notifications", () => {
  it("respects preferences for engagement types but always delivers safety notices", async () => {
    const u = await createUser();
    await updateNotificationPrefs(u.id, { newMessage: false });
    expect((await getNotificationPrefs(u.id)).newMessage).toBe(false);
    await notify({ userId: u.id, type: "new_message", title: "x" });
    await notify({ userId: u.id, type: "security", title: "New login", body: "b".repeat(400) });
    const items = await listNotifications(u.id);
    expect(items.map((n) => n.type)).toEqual(["security"]);
    expect(items[0]!.body.length).toBeLessThanOrEqual(280);
    expect(await unreadNotificationCount(u.id)).toBe(1);
    await markAllNotificationsRead(u.id);
    expect(await unreadNotificationCount(u.id)).toBe(0);
  });
});

describe("appeals & admin search", () => {
  it("lets a suspended user appeal once, and an admin overturn it (reinstating the account)", async () => {
    const user = await createUser("appellant");
    const admin = await createUser("admin");
    await getDb().insert(adminRoles).values({ userId: admin.id, role: "admin" });
    await setUserStatus({ id: admin.id, role: "admin" }, user.id, "suspend", "spam burst");
    const history = await listUserModerationHistory(user.id);
    expect(history.actions[0]?.action).toBe("suspend_user");
    const appeal = await createAppeal(user.id, { moderationActionId: history.actions[0]!.id, message: "It was my little brother, sorry!" });
    await expect(createAppeal(user.id, { message: "second appeal please" })).rejects.toMatchObject({ code: "appeal_open" });
    expect((await listAppeals("open")).some((r) => r.appeal.id === appeal!.id)).toBe(true);
    await resolveAppeal({ id: admin.id, role: "admin" }, appeal!.id, "overturned", "First offence");
    expect((await findActiveProfileByUsername(user.username))?.status).toBe("active");
    await expect(resolveAppeal({ id: admin.id, role: "admin" }, appeal!.id, "upheld", "again")).rejects.toMatchObject({ status: 409 });
    const found = await searchUsers(user.username);
    expect(found[0]).toMatchObject({ userId: user.id, status: "active" });
  });

  it("refuses appeals referencing someone else's moderation action", async () => {
    const a = await createUser();
    const b = await createUser();
    const admin = await createUser();
    await setUserStatus({ id: admin.id, role: "admin" }, b.id, "warn", "be nice");
    const [action] = (await listUserModerationHistory(b.id)).actions;
    await expect(createAppeal(a.id, { moderationActionId: action!.id, message: "not my action at all" })).rejects.toMatchObject({ status: 404 });
  });
});

describe("moderation pipeline (AI mocked at HTTP boundary)", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "k";
    resetServerEnvCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
    resetServerEnvCache();
  });
  const reply = (content: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }], usage: {} }), { status: 200 });

  it("holds high-severity messages and files an automatic report", async () => {
    const u = await createUser();
    const { messageId } = await send(u, { body: "you'd better watch out" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ flagged: true, categories: ["threat"], severity: "high", messageType: "other" })));
    await moderateDeliveredMessage(messageId, "you'd better watch out");
    expect((await getDb().query.messages.findFirst({ where: eq(messages.id, messageId) }))?.status).toBe("held");
    const auto = await getDb().query.reports.findFirst({ where: eq(reports.targetId, messageId) });
    expect(auto).toMatchObject({ reporterId: null, reason: "threat", status: "open" });
  });

  it("falls back to heuristics when AI is unavailable, and assesses reports", async () => {
    const u = await createUser();
    const body = "i know where you live";
    const { messageId } = await send(u, { body });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await moderateDeliveredMessage(messageId, body);
    expect((await listReports("open")).some((r) => r.targetId === messageId)).toBe(true);
    const r = await createReport({ reporterId: u.id, targetType: "message", targetId: messageId, reason: "threat", details: "" });
    await assessReport(r.id, body);
    expect((await getDb().query.reports.findFirst({ where: eq(reports.id, r.id) }))?.aiAssessment).toMatchObject({ model: "heuristic", severity: "high" });
  });
});

describe("analytics", () => {
  it("computes overview, zero-filled series, breakdowns and audit logs", async () => {
    const u = await createUser();
    await send(u);
    const o = await getOverview();
    expect(o.totalUsers).toBeGreaterThan(0);
    expect(o.totalMessages).toBeGreaterThan(0);
    const series = await getDailySeries(7);
    expect(series).toHaveLength(7);
    expect(series.at(-1)!.messages).toBeGreaterThan(0);
    const b = await getBreakdowns();
    expect(b).toHaveProperty("retention7d");
    expect(Array.isArray(await listAuditLogs(5))).toBe(true);
  });
});
