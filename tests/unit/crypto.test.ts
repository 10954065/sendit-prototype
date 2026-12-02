import { describe, expect, it } from "vitest";
import { dailyVisitorHash, hashIp, issueComposeToken, randomCode, verifyComposeToken } from "@/server/crypto";

const opts = { minAgeMs: 1500, maxAgeMs: 60_000 };

describe("compose tokens", () => {
  it("accepts a valid token after the minimum age", () => {
    const t = issueComposeToken("user-1", 1_000_000);
    expect(verifyComposeToken(t, "user-1", { ...opts, now: 1_002_000 })).toBe("ok");
  });
  it("rejects submissions that are too fast (bots)", () => {
    const t = issueComposeToken("user-1", 1_000_000);
    expect(verifyComposeToken(t, "user-1", { ...opts, now: 1_000_100 })).toBe("too_fast");
  });
  it("expires old tokens", () => {
    const t = issueComposeToken("user-1", 1_000_000);
    expect(verifyComposeToken(t, "user-1", { ...opts, now: 1_100_000 })).toBe("expired");
  });
  it("rejects tokens for a different recipient or with a forged signature", () => {
    const t = issueComposeToken("user-1", 1_000_000);
    expect(verifyComposeToken(t, "user-2", { ...opts, now: 1_002_000 })).toBe("invalid");
    expect(verifyComposeToken(t.replace(/.$/, (c) => (c === "a" ? "b" : "a")), "user-1", { ...opts, now: 1_002_000 })).toBe("invalid");
    expect(verifyComposeToken("garbage", "user-1", opts)).toBe("invalid");
  });
});

describe("hashing", () => {
  it("hashes IPs deterministically without exposing them", () => {
    expect(hashIp("1.2.3.4")).toBe(hashIp("1.2.3.4"));
    expect(hashIp("1.2.3.4")).not.toContain("1.2.3.4");
    expect(hashIp("1.2.3.4")).toHaveLength(64);
  });
  it("rotates visitor hashes daily", () => {
    const a = dailyVisitorHash("1.2.3.4", "ua", new Date("2026-12-01T10:00:00Z"));
    const b = dailyVisitorHash("1.2.3.4", "ua", new Date("2026-12-02T10:00:00Z"));
    expect(a).not.toBe(b);
  });
  it("generates unambiguous short codes", () => {
    const c = randomCode(7);
    expect(c).toMatch(/^[a-z2-9]{7}$/);
    expect(c).not.toMatch(/[01lio]/);
  });
});
