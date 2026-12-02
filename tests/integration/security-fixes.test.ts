import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/server/db";
import { adminRoles } from "@/server/db/schema";
import { createReport, resolveReport, setUserStatus } from "@/server/services/moderation";
import { createUser, nonce, resetVolatile, send } from "./helpers";

beforeEach(resetVolatile);

describe("security review regressions", () => {
  it("moderators cannot reinstate (or otherwise change) a banned account", async () => {
    const offender = await createUser();
    const admin = await createUser("admin");
    const mod = await createUser("mod");
    await setUserStatus({ id: admin.id, role: "admin" }, offender.id, "ban", "abuse");
    await expect(setUserStatus({ id: mod.id, role: "moderator" }, offender.id, "reinstate", "oops")).rejects.toMatchObject({ status: 403 });
    await expect(setUserStatus({ id: admin.id, role: "admin" }, offender.id, "reinstate", "appeal accepted")).resolves.toBeUndefined();
  });

  it("a client nonce reused by a different sender or recipient is rejected, not mapped to someone else's message", async () => {
    const a = await createUser();
    const b = await createUser();
    const n = nonce();
    await send(a, { clientNonce: n, ip: "1.2.3.4" });
    await expect(send(a, { clientNonce: n, ip: "9.8.7.6" })).rejects.toMatchObject({ code: "duplicate_request" });
    await expect(send(b, { clientNonce: n, ip: "1.2.3.4" })).rejects.toMatchObject({ code: "duplicate_request" });
    await expect(send(a, { clientNonce: n, ip: "1.2.3.4" })).resolves.toMatchObject({ duplicate: true });
  });

  it("two moderators resolving the same report concurrently: exactly one wins", async () => {
    const owner = await createUser();
    const m1 = await createUser("mod");
    const m2 = await createUser("mod");
    await getDb().insert(adminRoles).values([{ userId: m1.id, role: "moderator" }, { userId: m2.id, role: "moderator" }]);
    const { messageId } = await send(owner);
    const r = await createReport({ reporterId: owner.id, targetType: "message", targetId: messageId, reason: "spam", details: "" });
    const results = await Promise.allSettled([
      resolveReport({ id: m1.id, role: "moderator" }, r.id, { content: "remove", user: "none", note: "spam" }),
      resolveReport({ id: m2.id, role: "moderator" }, r.id, { content: "dismiss", user: "none", note: "fine" }),
    ]);
    expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((x) => x.status === "rejected")).toHaveLength(1);
  });
});
