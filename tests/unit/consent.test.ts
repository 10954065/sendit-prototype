import { describe, expect, it } from "vitest";
import { contentHash, resolveConsent } from "@/server/services/messages";
import { ApiError } from "@/server/errors";

describe("resolveConsent", () => {
  it("guests never get a consent record (always anonymous forever)", () => {
    expect(resolveConsent(null, "anonymous_forever", false).record).toBeNull();
  });
  it("guests cannot choose reveal_eligible", () => {
    expect(() => resolveConsent(null, "reveal_eligible", true)).toThrow(ApiError);
  });
  it("registered default is anonymous_forever", () => {
    expect(resolveConsent("u1", "anonymous_forever", false).record).toEqual({ choice: "anonymous_forever", explicit: false });
  });
  it("reveal_eligible requires explicit, affirmative confirmation", () => {
    expect(() => resolveConsent("u1", "reveal_eligible", false)).toThrow(/confirm/i);
    expect(resolveConsent("u1", "reveal_eligible", true).record).toEqual({ choice: "reveal_eligible", explicit: true });
  });
});

describe("contentHash", () => {
  it("is case/whitespace-insensitive and recipient-scoped", () => {
    expect(contentHash("r1", "Hello  World")).toBe(contentHash("r1", "hello world"));
    expect(contentHash("r1", "hi")).not.toBe(contentHash("r2", "hi"));
  });
});
