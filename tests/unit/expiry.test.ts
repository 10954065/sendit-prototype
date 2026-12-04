import { describe, expect, it } from "vitest";
import { expiryInfo } from "@/lib/expiry";

const now = Date.parse("2026-12-04T12:00:00Z");
const at = (ms: number) => new Date(now + ms).toISOString();
const H = 3_600_000;

describe("expiryInfo", () => {
  it("returns nothing for kept messages", () => {
    expect(expiryInfo(null, now)).toBeNull();
  });
  it("counts whole hours and stays calm until the last 6 hours", () => {
    expect(expiryInfo(at(47.5 * H), now)).toEqual({ short: "47h left", long: "in 47 hours", soon: false });
    expect(expiryInfo(at(6 * H), now)?.soon).toBe(false);
    expect(expiryInfo(at(5.9 * H), now)).toMatchObject({ short: "5h left", soon: true });
    expect(expiryInfo(at(1 * H), now)?.long).toBe("in 1 hour");
  });
  it("switches to minutes in the last hour and never shows zero", () => {
    expect(expiryInfo(at(20 * 60_000), now)).toEqual({ short: "20m left", long: "in 20 minutes", soon: true });
    expect(expiryInfo(at(-5000), now)?.short).toBe("1m left");
  });
});
