import { describe, expect, it } from "vitest";
import { CARD_HEIGHT, CARD_WIDTH, computeCardLayout, LINK_CHIP_GAP, LINK_CHIP_HEIGHT, computePhotoPromptLayout, computeReplyLayout, computePromptLayout, coverCrop, fitText, MIN_PHOTO_HEIGHT, WATERMARK_HEIGHT, SAFE_BOTTOM, SAFE_TOP, SIDE_MARGIN, wrapText, type Measure } from "@/lib/story-card/layout";
import { getStoryTheme, STORY_THEME_IDS } from "@/lib/story-card/themes";

// Deterministic fake: every character is 0.55em wide.
const measure: Measure = (text, size) => text.length * size * 0.55;

describe("wrapText", () => {
  it("wraps on word boundaries within maxWidth", () => {
    const lines = wrapText("the quick brown fox jumps over the lazy dog", 200, 20, 400, measure);
    for (const l of lines) expect(measure(l, 20, 400)).toBeLessThanOrEqual(200);
    expect(lines.join(" ")).toBe("the quick brown fox jumps over the lazy dog");
  });
  it("breaks words longer than a line", () => {
    const lines = wrapText("a".repeat(100), 110, 20, 400, measure);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(l, 20, 400)).toBeLessThanOrEqual(110);
  });
  it("preserves explicit newlines", () => {
    expect(wrapText("one\ntwo", 1000, 20, 400, measure)).toEqual(["one", "two"]);
  });
});

describe("fitText", () => {
  it("uses the largest size that fits", () => {
    const r = fitText("short", { maxWidth: 900, maxHeight: 500, maxSize: 80, minSize: 30, lineHeight: 1.2, weight: 700 }, measure);
    expect(r.fontSize).toBe(80);
    expect(r.truncated).toBe(false);
  });
  it("shrinks long text and never exceeds maxHeight", () => {
    const r = fitText("word ".repeat(120), { maxWidth: 900, maxHeight: 600, maxSize: 80, minSize: 30, lineHeight: 1.2, weight: 700 }, measure);
    expect(r.fontSize).toBeLessThan(80);
    expect(r.height).toBeLessThanOrEqual(600);
  });
  it("ellipsizes when even the minimum size overflows", () => {
    const r = fitText("word ".repeat(1000), { maxWidth: 500, maxHeight: 200, maxSize: 60, minSize: 30, lineHeight: 1.2, weight: 700 }, measure);
    expect(r.truncated).toBe(true);
    expect(r.lines.at(-1)?.endsWith("…")).toBe(true);
    expect(r.height).toBeLessThanOrEqual(200);
  });
});

describe("computeCardLayout", () => {
  it("is a 1080x1920 (9:16) canvas", () => {
    expect(CARD_WIDTH / CARD_HEIGHT).toBeCloseTo(9 / 16);
  });
  it.each([
    ["tiny", "ok"],
    ["What's the one thing you'd change about our friendship if you could? Be honest!", "Honestly? Nothing. Maybe that you'd reply to my texts faster 😂 love you though."],
    ["q ".repeat(400), "a ".repeat(500)],
  ])("keeps all content inside the safe area (%#)", (question, answer) => {
    for (const showCta of [true, false]) {
      const l = computeCardLayout({ question, answer, showCta, answerWeight: 800 }, measure);
      expect(l.questionCard.y).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(l.questionCard.x).toBe(SIDE_MARGIN);
      expect(l.questionCard.x + l.questionCard.width).toBeLessThanOrEqual(CARD_WIDTH - SIDE_MARGIN);
      const answerBottom = l.answer.y + l.answer.height;
      const limit = l.cta ? l.cta.y : SAFE_BOTTOM;
      expect(answerBottom).toBeLessThanOrEqual(limit);
      if (l.cta) expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(SAFE_BOTTOM);
    }
  });
  it.each([
    ["tell me something", "dubai i twisted my leg", "oops that's bad, have you been to the doctor?"],
    ["p ".repeat(200), "q ".repeat(400), "a ".repeat(500)],
  ])("fits the whole conversation (post → reply → answer) in the safe area (%#)", (context, question, answer) => {
    for (const showCta of [true, false]) {
      const l = computeCardLayout({ context, question, answer, showCta, answerWeight: 800 }, measure);
      expect(l.context).not.toBeNull();
      const post = l.context!.card;
      expect(post.y).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(post.x).toBe(SIDE_MARGIN);
      expect(l.context!.text.lines.length).toBeLessThanOrEqual(3);
      expect(l.context!.text.fontSize).toBeGreaterThanOrEqual(36); // readable at story size
      expect(post.y + post.height).toBeLessThan(l.questionCard.y);
      expect(l.question.fontSize).toBeGreaterThanOrEqual(36);
      expect(l.answerLabelY).toBeGreaterThan(l.questionCard.y + l.questionCard.height);
      expect(l.answer.y).toBeGreaterThan(l.answerLabelY!);
      // The answer is the point of the story: it never gets squeezed below readable size.
      expect(l.answer.fontSize).toBeGreaterThanOrEqual(38);
      expect(l.answer.lines.length).toBeGreaterThanOrEqual(Math.min(3, wrapText(answer, CARD_WIDTH - SIDE_MARGIN * 2, 38, 800, measure).length));
      const limit = l.cta ? l.cta.y : SAFE_BOTTOM;
      expect(l.answer.y + l.answer.height).toBeLessThanOrEqual(limit);
      if (l.cta) expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(SAFE_BOTTOM);
    }
  });
  it("adds no post line for ordinary messages", () => {
    expect(computeCardLayout({ question: "hi", answer: "hey", showCta: true, answerWeight: 800 }, measure).context).toBeNull();
  });
});

describe("themes", () => {
  it("provides all 8 required themes", () => {
    expect(STORY_THEME_IDS).toEqual(expect.arrayContaining(["minimal", "gradient", "dark", "light", "colourful", "romantic", "playful", "bold"]));
  });
  it("falls back to gradient for unknown themes", () => {
    expect(getStoryTheme("nope").id).toBe("gradient");
  });
});

describe("computePromptLayout (post cards)", () => {
  it.each(["whats up guys", "confession time 🤫 tell me your deepest secret", "w ".repeat(60)])("keeps the post inside the safe area: %#", (text) => {
    const l = computePromptLayout(text, measure);
    expect(l.card.y).toBeGreaterThanOrEqual(SAFE_TOP);
    expect(l.card.x + l.card.width).toBeLessThanOrEqual(CARD_WIDTH - SIDE_MARGIN);
    expect(l.replyBox.y + l.replyBox.height).toBeLessThanOrEqual(l.card.y + l.card.height);
    expect(l.card.y + l.card.height).toBeLessThanOrEqual(l.cta.y);
    expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(SAFE_BOTTOM);
  });
  it("uses a big font for short posts", () => {
    expect(computePromptLayout("whats up guys", measure).prompt.fontSize).toBeGreaterThanOrEqual(80);
  });
});

describe("watermark strip", () => {
  it.each([["q", "a"], ["q ".repeat(400), "a ".repeat(500)]])("answer cards never overlap the watermark (%#)", (question, answer) => {
    for (const showCta of [true, false]) {
      const l = computeCardLayout({ question, answer, showCta, answerWeight: 800 }, measure);
      const stripTop = SAFE_BOTTOM - WATERMARK_HEIGHT;
      expect(l.answer.y + l.answer.height).toBeLessThanOrEqual(stripTop);
      if (l.cta) expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(stripTop);
      expect(l.watermarkY).toBeGreaterThan(stripTop);
      expect(l.watermarkY).toBeLessThan(SAFE_BOTTOM);
    }
  });
  it("post cards never overlap the watermark", () => {
    const l = computePromptLayout("w ".repeat(60), measure);
    expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(SAFE_BOTTOM - WATERMARK_HEIGHT);
    expect(l.watermarkY).toBeLessThan(SAFE_BOTTOM);
  });
});

describe("photo post cards", () => {
  it.each([["hi"], ["rate my fit 1 to 10 be honest"], ["w ".repeat(60)]])("keep the photo big, the card below it and clear of the watermark (%#)", (text) => {
    const l = computePhotoPromptLayout(text, measure);
    expect(l.photo.height).toBeGreaterThanOrEqual(MIN_PHOTO_HEIGHT);
    expect(l.photo.y).toBeGreaterThanOrEqual(SAFE_TOP);
    expect(l.photo.x).toBeGreaterThanOrEqual(SIDE_MARGIN);
    expect(l.photo.x + l.photo.width).toBeLessThanOrEqual(CARD_WIDTH - SIDE_MARGIN);
    // The text card overlaps the photo's bottom edge on purpose, and sits above the CTA.
    expect(l.card.y).toBeLessThan(l.photo.y + l.photo.height);
    expect(l.card.y).toBeGreaterThan(l.photo.y + MIN_PHOTO_HEIGHT / 2);
    expect(l.card.y + l.card.height).toBeLessThanOrEqual(l.cta.y);
    expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(SAFE_BOTTOM - WATERMARK_HEIGHT);
    expect(l.prompt.lines.length).toBeGreaterThan(0);
  });

  it("crops photos to fill the frame without distortion, biased toward the top", () => {
    const portrait = coverCrop(1000, 2000, 800, 600);
    expect(portrait.sw / portrait.sh).toBeCloseTo(800 / 600);
    expect(portrait.sx).toBe(0);
    expect(portrait.sy).toBeGreaterThan(0);
    expect(portrait.sy).toBeLessThan((2000 - portrait.sh) / 2);
    const landscape = coverCrop(2000, 1000, 800, 600);
    expect(landscape.sh).toBe(1000);
    expect(landscape.sx).toBeCloseTo((2000 - landscape.sw) / 2);
  });

  it("every theme defines how it dresses a photo", () => {
    for (const id of STORY_THEME_IDS) {
      const p = getStoryTheme(id).photo;
      expect(p.tint).toBeGreaterThan(0.5);
      expect(p.tint).toBeLessThanOrEqual(1);
      expect(Math.abs(p.tilt)).toBeLessThanOrEqual(4);
    }
  });
});

describe("reply cards (share a reply without answering)", () => {
  const cases = [
    { prompt: "confession time 🤫 tell me your deepest secret", reply: "i still sleep with my childhood teddy bear 🧸" },
    { prompt: null, reply: "your laugh is honestly contagious" },
    { prompt: "w ".repeat(80), reply: "x ".repeat(400) },
  ];

  it.each(cases.flatMap((c) => [0, 0.42, 1].flatMap((position) => [true, false].map((withLink) => ({ ...c, position, withLink })))))(
    "stays on screen and clear of the logo (%#)",
    (input) => {
      const l = computeReplyLayout(input, measure);
      expect(l.card.y).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(l.card.y + l.card.height).toBeLessThanOrEqual(SAFE_BOTTOM - WATERMARK_HEIGHT);
      expect(l.reply.lines.length).toBeGreaterThan(0);
      if (input.withLink) {
        expect(l.cta).not.toBeNull();
        expect(l.card.y + l.card.height).toBeLessThanOrEqual(l.cta!.y);
      } else {
        expect(l.cta).toBeNull();
      }
      if (!input.prompt) expect(l.prompt).toBeNull();
    },
  );

  it("dragging moves the sticker, top to bottom", () => {
    const top = computeReplyLayout({ ...cases[0]!, withLink: false, position: 0 }, measure);
    const bottom = computeReplyLayout({ ...cases[0]!, withLink: false, position: 1 }, measure);
    expect(bottom.card.y).toBeGreaterThan(top.card.y + 300);
    const clamped = computeReplyLayout({ ...cases[0]!, withLink: false, position: 7 }, measure);
    expect(clamped.card.y).toBe(bottom.card.y);
  });
});

describe("link pill (instead of a printed URL)", () => {
  const stripTop = SAFE_BOTTOM - WATERMARK_HEIGHT;
  const texts = ["hi", "confession time 🤫 tell me your deepest secret", "w ".repeat(60)];

  it.each(texts)("sits right under the post card and above the logo (%#)", (text) => {
    for (const l of [computePromptLayout(text, measure), computePhotoPromptLayout(text, measure)]) {
      const cardBottom = l.card.y + l.card.height;
      expect(l.cta.y - cardBottom).toBe(LINK_CHIP_GAP);
      expect(l.cta.height).toBe(LINK_CHIP_HEIGHT);
      expect(l.cta.y + l.cta.height).toBeLessThanOrEqual(stripTop);
    }
  });

  it.each([["q", "a"], ["q ".repeat(400), "a ".repeat(500)]])("follows the answer on answer cards (%#)", (question, answer) => {
    const l = computeCardLayout({ question, answer, showCta: true, answerWeight: 800 }, measure);
    expect(l.cta!.y - (l.answer.y + l.answer.height)).toBe(LINK_CHIP_GAP);
    expect(l.cta!.y + l.cta!.height).toBeLessThanOrEqual(stripTop);
  });

  it("moves with the dragged reply sticker", () => {
    const input = { prompt: "rate me", reply: "a solid 9 🔥", withLink: true };
    for (const position of [0, 0.5, 1]) {
      const l = computeReplyLayout({ ...input, position }, measure);
      expect(l.cta!.y - (l.card.y + l.card.height)).toBe(LINK_CHIP_GAP);
      expect(l.cta!.y + l.cta!.height).toBeLessThanOrEqual(stripTop);
    }
  });
});
