import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "@/server/services/inbox";
import { scaled, windowStartFor } from "@/server/services/rate-limit";
import { renderEmailHtml } from "@/server/email";
import { sniffImageMime, sanitizeSource } from "@/server/services/profiles";
import { estimateCostUsd } from "@/server/ai/groq";

describe("cursor pagination", () => {
  it("round-trips", () => {
    const id = "6f1c2b8e-1111-4a2b-9c3d-123456789abc";
    const c = encodeCursor("2026-12-01T10:00:00.000Z", id);
    expect(decodeCursor(c)).toEqual({ createdAt: new Date("2026-12-01T10:00:00.000Z"), id });
  });
  it("rejects tampered cursors", () => {
    expect(decodeCursor("not-a-cursor")).toBeNull();
    expect(decodeCursor(Buffer.from("2026-12-01|'; drop table").toString("base64url"))).toBeNull();
  });
});

describe("rate limit helpers", () => {
  it("aligns windows", () => {
    expect(windowStartFor(3_725_000, 3600).getTime()).toBe(3_600_000);
  });
  it("scales limits via RATE_LIMIT_MULTIPLIER", () => {
    process.env.RATE_LIMIT_MULTIPLIER = "3";
    expect(scaled({ name: "x", limit: 4, windowSeconds: 60 }).limit).toBe(12);
    delete process.env.RATE_LIMIT_MULTIPLIER;
    expect(scaled({ name: "x", limit: 4, windowSeconds: 60 }).limit).toBe(4);
  });
});

describe("email rendering", () => {
  it("escapes HTML in user-influenced fields", () => {
    const html = renderEmailHtml({ to: "a@b.c", subject: "s", heading: "<script>x</script>", body: "b", actionLabel: "Go", actionUrl: "https://x.y/?a=1&b=2" });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a=1&amp;b=2");
  });
});

describe("upload sniffing", () => {
  it("detects image types by magic bytes, not extension", () => {
    expect(sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe("image/png");
    expect(sniffImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImageMime(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("image/webp");
    expect(sniffImageMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("misc", () => {
  it("sanitizes referral sources", () => {
    expect(sanitizeSource("WhatsApp")).toBe("whatsapp");
    expect(sanitizeSource("<script>")).toBeNull();
  });
  it("estimates AI cost", () => {
    expect(estimateCostUsd("openai/gpt-oss-20b", 1_000_000, 0)).toBeCloseTo(0.17);
  });
});
