import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { adminRoles, answers, prompts } from "@/server/db/schema";
import { exportAccountData } from "@/server/services/account";
import { saveAnswer } from "@/server/services/answers";
import { createReport, resolveReport } from "@/server/services/moderation";
import { createPrompt } from "@/server/services/prompts";
import { recordProfileVisit, updateProfile } from "@/server/services/profiles";
import { createUser, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

describe("security review round 2", () => {
  it("removing a reported message also takes down public answers that quote it", async () => {
    const owner = await createUser();
    const mod = await createUser("mod");
    await getDb().insert(adminRoles).values({ userId: mod.id, role: "moderator" });
    const { messageId } = await send(owner, { body: "something nasty" });
    const a = await saveAnswer(owner.id, { messageId, body: "replying", theme: "gradient", showCta: true, visibility: "public", aiAssisted: false });
    const r = await createReport({ reporterId: owner.id, targetType: "message", targetId: messageId, reason: "harassment", details: "" });
    await resolveReport({ id: mod.id, role: "moderator" }, r.id, { content: "remove", user: "none", note: "abusive" });
    expect((await getDb().query.answers.findFirst({ where: eq(answers.id, a.id) }))?.status).toBe("removed");
  });

  it("refuses abusive post text and profile text that would appear in link previews", async () => {
    const u = await createUser();
    await expect(createPrompt(u.id, { text: "kys loser", theme: "gradient" })).rejects.toMatchObject({ code: "content_not_allowed" });
    await expect(updateProfile(u.id, { bio: "i know where you live" })).rejects.toMatchObject({ code: "content_not_allowed" });
    await expect(createPrompt(u.id, { text: "confession time 🤫", theme: "gradient" })).resolves.toBeTruthy();
  });

  it("posts can be reported, and removing one closes it", async () => {
    const owner = await createUser();
    const reporter = await createUser();
    const mod = await createUser("mod");
    await getDb().insert(adminRoles).values({ userId: mod.id, role: "moderator" });
    const post = await createPrompt(owner.id, { text: "rate me 1 to 10", theme: "bold" });
    const r = await createReport({ reporterId: reporter.id, targetType: "prompt", targetId: post.id, reason: "spam", details: "" });
    await resolveReport({ id: mod.id, role: "moderator" }, r.id, { content: "remove", user: "none", note: "spam" });
    expect((await getDb().query.prompts.findFirst({ where: eq(prompts.id, post.id) }))?.active).toBe(false);
  });

  it("counts a visitor once per page per day", async () => {
    const u = await createUser();
    for (let i = 0; i < 5; i++) await recordProfileVisit({ profileUserId: u.id, page: "send", ip: "41.2.2.2", userAgent: "ua", source: null });
    const rows = await getDb().execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM profile_visits WHERE profile_user_id = ${u.id}`);
    expect(rows.rows[0]?.n).toBe(1);
  });

  it("exports no internal referral or moderation-note fields", async () => {
    const u = await createUser();
    const data = await exportAccountData(u.id);
    expect(data.profile).not.toHaveProperty("referredBy");
    expect(data.profile).not.toHaveProperty("statusReason");
  });
});
