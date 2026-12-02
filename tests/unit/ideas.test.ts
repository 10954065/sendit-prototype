import { describe, expect, it } from "vitest";
import { AI_QUESTION_CATEGORIES, LIMITS } from "@/lib/constants";
import { classifyTopic, generateIdeas, ideaKey, IdeaTopicError, normalizeTopic, seededRandom } from "@/lib/ideas/engine";
import { TRENDING_TOPICS } from "@/lib/ideas/templates";
import { screenText } from "@/lib/moderation/heuristics";

const SLOT = /\{[a-zA-Z]+\}/;
const DASHES = /[—–]|--/;

function expectPostable(items: string[]) {
  for (const idea of items) {
    expect(idea.length, idea).toBeLessThanOrEqual(LIMITS.promptMax);
    expect(idea, idea).not.toMatch(SLOT);
    expect(idea, idea).not.toMatch(DASHES);
    expect(idea, idea).not.toMatch(/^[!@]/);
    expect(idea.charAt(0), idea).toBe(idea.charAt(0).toUpperCase());
    expect(screenText(idea).severity, idea).toBe("none");
  }
}

describe("topic understanding", () => {
  it.each([
    ["afrobeats", "music"], ["Arsenal vs Chelsea", "football"], ["jollof", "food"], ["my new fit", "fashion"],
    ["exam season", "school"], ["situationships", "love"], ["TikTok trends", "social"], ["Detty December", "party"],
    ["my new haircut", "beauty"], ["side hustle", "money"], ["gym era", "fitness"], ["iPhone vs Android", "tech"],
  ])("%s is about %s", (topic, domain) => {
    expect(classifyTopic(topic)?.id).toBe(domain);
  });

  it("leaves unknown topics generic", () => {
    expect(classifyTopic("quantum knitting")).toBeNull();
  });
});

describe("normalizeTopic", () => {
  it("cleans hashtags, shouting, filler words and trailing punctuation", () => {
    expect(normalizeTopic("#DettyDecember").text).toBe("Detty December");
    expect(normalizeTopic("FOOTBALL!!!").text).toBe("football");
    expect(normalizeTopic("  about   exams?  ").text).toBe("exams");
  });

  it("knows when a topic is yours", () => {
    expect(normalizeTopic("My new haircut")).toEqual({ text: "my new haircut", owned: true });
    expect(normalizeTopic("football").owned).toBe(false);
  });

  it("caps long topics on a word boundary", () => {
    const t = normalizeTopic("the most incredibly long topic anyone has ever typed into this box").text;
    expect(t.length).toBeLessThanOrEqual(40);
    expect(t.endsWith(" ")).toBe(false);
  });

  it.each(["", "   ", "#", "send nudes", "kys", "drugs", "how to kill time", "call 024 123 4567", "https://spam.example"])("refuses %j", (topic) => {
    expect(() => normalizeTopic(topic)).toThrow(IdeaTopicError);
  });
});

describe("generateIdeas", () => {
  it("writes 5 varied, postable ideas about any typed topic", () => {
    for (const topic of ["afrobeats", "my new haircut", "quantum knitting", "Black Stars", "rainy days", "#GymEra"]) {
      const r = generateIdeas({ mode: "questions", topic, random: seededRandom(7) });
      expect(r.items).toHaveLength(5);
      expect(new Set(r.items.map(ideaKey)).size).toBe(5);
      expectPostable(r.items);
    }
  });

  it("mentions the topic and uses domain knowledge when it recognises it", () => {
    const r = generateIdeas({ mode: "questions", topic: "jollof", random: seededRandom(3) });
    expect(r.domain).toBe("food");
    expect(r.items.some((i) => i.toLowerCase().includes("jollof"))).toBe(true);
  });

  it("phrases owned topics naturally", () => {
    const r = generateIdeas({ mode: "questions", topic: "my new haircut", count: 20, random: seededRandom(11) });
    expect(r.items.some((i) => /my new haircut/i.test(i))).toBe(true);
    // General only phrasings never appear for something you own.
    expect(r.items.join("\n")).not.toMatch(/Explain my new haircut|Give me your my new haircut/i);
  });

  it("covers every category chip and story prompts", () => {
    for (const { value } of AI_QUESTION_CATEGORIES) {
      const r = generateIdeas({ mode: "questions", category: value, random: seededRandom(5) });
      expect(r.items.length, value).toBe(5);
      expectPostable(r.items);
    }
    const starters = generateIdeas({ mode: "starters", random: seededRandom(9) });
    expect(starters.items).toHaveLength(5);
    expectPostable(starters.items);
  });

  it("random picks a trending topic and says which", () => {
    const r = generateIdeas({ mode: "questions", category: "random", random: seededRandom(2) });
    expect(TRENDING_TOPICS.map((t) => normalizeTopic(t).text)).toContain(r.topic);
  });

  it("avoids repeats across taps until it runs out", () => {
    const seen = new Set<string>();
    const random = seededRandom(21);
    for (let tap = 0; tap < 4; tap++) {
      const r = generateIdeas({ mode: "questions", topic: "football", seen, random });
      for (const idea of r.items) {
        expect(seen.has(ideaKey(idea)), idea).toBe(false);
        seen.add(ideaKey(idea));
      }
    }
  });

  it("every trending topic produces safe ideas", () => {
    for (const topic of TRENDING_TOPICS) {
      const r = generateIdeas({ mode: "questions", topic, random: seededRandom(topic.length) });
      expect(r.items, topic).toHaveLength(5);
      expectPostable(r.items);
    }
  });
});
