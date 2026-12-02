import { describe, expect, it } from "vitest";
import { screenText, shouldBlur } from "@/lib/moderation/heuristics";

describe("screenText", () => {
  it("passes friendly messages", () => {
    expect(screenText("you're honestly the funniest person in our class 😂").severity).toBe("none");
  });
  it.each([
    ["I will hurt you", "threat"],
    ["i know where you live", "threat"],
    ["just kys", "self_harm"],
    ["send me nudes", "sexual"],
    ["you're so ugly", "harassment"],
    ["call me +233 24 123 4567", "personal_info"],
    ["click https://a.co and https://b.co", "spam"],
    ["free crypto giveaway http://x.y", "spam"],
  ])("flags %s as %s", (text, flag) => {
    expect(screenText(text).flags).toContain(flag);
  });
  it("rates threats high and blurs medium+", () => {
    expect(screenText("I'm gonna find you").severity).toBe("high");
    expect(shouldBlur("high")).toBe(true);
    expect(shouldBlur("medium")).toBe(true);
    expect(shouldBlur("low")).toBe(false);
  });
});
