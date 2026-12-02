import { describe, expect, it } from "vitest";
import { cleanText, normalizeUsername, passwordSchema, registerSchema, sendMessageSchema, usernameProblem, usernameSchema } from "@/lib/validation";

describe("username validation", () => {
  it("normalizes case, whitespace and a leading @", () => {
    expect(normalizeUsername("  @Ama_Mensah ")).toBe("ama_mensah");
  });
  it.each([
    ["ab", "length"],
    ["a".repeat(25), "length"],
    ["_ama", "format"],
    ["ama.", "format"],
    ["am..a", "format"],
    ["ama-mensah", "format"],
    ["admin", "reserved"],
    ["inbox", "reserved"],
  ])("rejects %s (%s)", (input, problem) => {
    expect(usernameProblem(input)).toBe(problem);
  });
  it.each(["ama", "ama_mensah", "kofi.b", "user123"])("accepts %s", (u) => {
    expect(usernameProblem(u)).toBeNull();
    expect(usernameSchema.parse(u)).toBe(u);
  });
});

describe("message validation", () => {
  const base = { username: "ama", body: "hi", clientNonce: "abcdefghijklmnop", composeToken: "1.2.signature" };

  it("defaults consent to anonymous_forever", () => {
    expect(sendMessageSchema.parse(base).consent).toBe("anonymous_forever");
  });
  it("rejects reveal_eligible without explicit confirmation", () => {
    expect(sendMessageSchema.safeParse({ ...base, consent: "reveal_eligible" }).success).toBe(false);
  });
  it("accepts reveal_eligible with confirmation", () => {
    expect(sendMessageSchema.parse({ ...base, consent: "reveal_eligible", revealConsentConfirmed: true }).consent).toBe("reveal_eligible");
  });
  it("rejects empty and whitespace-only messages", () => {
    expect(sendMessageSchema.safeParse({ ...base, body: "   \n " }).success).toBe(false);
  });
  it("rejects bodies over the limit", () => {
    expect(sendMessageSchema.safeParse({ ...base, body: "x".repeat(501) }).success).toBe(false);
  });
  it("rejects a filled honeypot", () => {
    expect(sendMessageSchema.safeParse({ ...base, website: "http://spam" }).success).toBe(false);
  });
  it("strips control and bidi characters", () => {
    expect(cleanText("hi‮there\u0007\n\n\n\nyo")).toBe("hithere\n\nyo");
  });
});

describe("auth validation", () => {
  it("requires letters and numbers in passwords", () => {
    expect(passwordSchema.safeParse("password").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("pass1234").success).toBe(true);
  });
  it("requires accepting the terms", () => {
    expect(registerSchema.safeParse({ name: "Ama", email: "a@b.co", password: "pass1234", acceptTerms: false }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "Ama", email: "a@b.co", password: "pass1234", acceptTerms: true }).success).toBe(true);
  });
});
