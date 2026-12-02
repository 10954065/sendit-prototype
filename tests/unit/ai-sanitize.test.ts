import { describe, expect, it } from "vitest";
import { sanitizeSuggestions } from "@/server/ai/service";

describe("sanitizeSuggestions", () => {
  it("trims, de-duplicates, enforces length and drops anything our heuristics flag", () => {
    const out = sanitizeSuggestions(['  "Rate my vibe"  ', "rate my vibe", "x".repeat(300), "kys lol", "What's your dream trip?"], 120);
    expect(out).toEqual(["Rate my vibe", "What's your dream trip?"]);
  });
});
