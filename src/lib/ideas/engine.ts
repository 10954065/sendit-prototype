/**
 * Lowkie's idea engine: turns any topic (or a category) into postable questions and
 * story prompts using a hand-built topic lexicon and templates. No AI, no network:
 * it runs on the device, works offline, and is instant.
 */
import { LIMITS } from "@/lib/constants";
import { screenText } from "@/lib/moderation/heuristics";
import { DOMAINS, getDomain, type Domain } from "./domains";
import { CATEGORY_TEMPLATES, GENERIC_EMOJI, RATE_ME, STARTER_TEMPLATES, TOPIC_TEMPLATES, TRENDING_TOPICS } from "./templates";

export type IdeaMode = "questions" | "starters";
type Random = () => number;

export class IdeaTopicError extends Error {}

export interface NormalizedTopic {
  text: string;
  /** "my new haircut" style topics read differently ("Rate my new haircut" vs "Explain football"). */
  owned: boolean;
}

export interface IdeaRequest {
  mode: IdeaMode;
  category?: string;
  topic?: string;
  /** Ideas already shown this session; avoided while fresh ones remain. */
  seen?: ReadonlySet<string>;
  count?: number;
  random?: Random;
}

export interface IdeaResult {
  items: string[];
  /** The cleaned topic the ideas are about (also set when "random" picked one). */
  topic: string | null;
  /** What the engine understood the topic to be about, e.g. "music". */
  domain: string | null;
}

export const MAX_TOPIC_LENGTH = 40;
const DEFAULT_COUNT = 5;
const VARIANTS_PER_TEMPLATE = 3;
/** Topics we won't build posts around, on top of the shared message heuristics. */
const BLOCKED_TOPIC = /\b(sex|sexy|porn|nudes?|naked|nsfw|xxx|rape|suicide|self ?harm|kill|murder|drugs?|weed|cocaine|guns?|terror\w*)\b/i;

/** Deterministic PRNG for tests and reproducible shuffles. */
export function seededRandom(seed: number): Random {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function pick<T>(items: readonly T[], random: Random): T {
  return items[Math.floor(random() * items.length)] as T;
}

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function normalizeTopic(raw: string): NormalizedTopic {
  const hadHashtag = /#\w/.test(raw);
  let t = raw.replace(/https?:\/\/\S+|www\.\S+/gi, " ").replace(/[#@]/g, " ");
  if (hadHashtag) t = t.replace(/([a-z])([A-Z])/g, "$1 $2");
  t = t.replace(/\s+/g, " ").trim().replace(/^(about|on|regarding)\s+/i, "").replace(/[?!.,;:]+$/, "").trim();
  if (/[A-Z]/.test(t) && t === t.toUpperCase()) t = t.toLowerCase();
  if (!t) throw new IdeaTopicError("Type a topic first, like football, exams or my new haircut.");
  if (t.length > MAX_TOPIC_LENGTH) t = t.slice(0, MAX_TOPIC_LENGTH).replace(/\s+\S*$/, "").trim() || t.slice(0, MAX_TOPIC_LENGTH);
  const screened = screenText(t);
  if (BLOCKED_TOPIC.test(t) || screened.severity === "medium" || screened.severity === "high" || screened.flags.includes("personal_info")) {
    throw new IdeaTopicError("Let's keep ideas fun and friendly. Try another topic 🙂");
  }
  const owned = /^(my|our)\s/i.test(t);
  if (owned) t = t.replace(/^(my|our)\s/i, (m) => m.toLowerCase());
  return { text: t, owned };
}

/** Which domain a topic belongs to, by keyword hits (phrases count double). */
export function classifyTopic(text: string): Domain | null {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const padded = ` ${words.join(" ")} `;
  // Simple plural folding so "situationships" or "braids" match "situationship" / "braid".
  const singular = ` ${words.map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)).join(" ")} `;
  let best: { domain: Domain; score: number } | null = null;
  for (const domain of DOMAINS) {
    let score = 0;
    for (const kw of domain.keywords) if (padded.includes(` ${kw} `) || singular.includes(` ${kw} `)) score += kw.includes(" ") ? 2 : 1;
    if (score > 0 && (!best || score > best.score)) best = { domain, score };
  }
  return best?.domain ?? null;
}

interface FillContext {
  topic?: NormalizedTopic;
  domain?: Domain | null;
  random: Random;
}

/** Fills one template; returns null when it can't be filled sensibly or is too long to post. */
function fill(template: string, ctx: FillContext): string | null {
  let t = template;
  if (t.startsWith("!") || t.startsWith("@")) {
    if (!ctx.topic) return null;
    if ((t[0] === "!") === ctx.topic.owned) return null;
    t = t.slice(1);
  }
  if (/\{[tT]opic\}/.test(t) && !ctx.topic) return null;
  if (/\{(a|b)\}/.test(t)) {
    if (!ctx.domain?.pairs.length) return null;
    const pair = pick(ctx.domain.pairs, ctx.random);
    const [a, b] = ctx.random() < 0.5 ? pair : [pair[1], pair[0]];
    t = t.replace("{a}", a).replace("{b}", b);
  }
  if (t.includes("{thing}")) {
    const things = ctx.domain?.things.length ? ctx.domain.things : RATE_ME;
    t = t.replace("{thing}", pick(things, ctx.random));
  }
  if (ctx.topic) {
    const topic = ctx.topic.text;
    t = t.replaceAll("{Topic}", topic.charAt(0).toUpperCase() + topic.slice(1)).replaceAll("{topic}", topic);
  }
  t = t.replaceAll("{e}", pick(ctx.domain?.emoji.length ? ctx.domain.emoji : GENERIC_EMOJI, ctx.random));
  t = t.replace(/\s+/g, " ").trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length <= LIMITS.promptMax ? t : null;
}

function expand(templates: readonly string[], ctx: FillContext): string[] {
  const out: string[] = [];
  for (const template of templates) {
    // Only word slots make genuinely different ideas; a different emoji alone does not.
    const variants = /\{(thing|a|b)\}/.test(template) ? VARIANTS_PER_TEMPLATE : 1;
    for (let i = 0; i < variants; i++) {
      const idea = fill(template, ctx);
      if (idea) out.push(idea);
    }
  }
  return out;
}

/** Identity of an idea for de-duplication: its words, ignoring case, emoji and punctuation. */
export function ideaKey(idea: string): string {
  return idea.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Takes from each pool in turn so results mix formats instead of clustering. */
function interleave(pools: string[][], count: number, seen: ReadonlySet<string>): string[] {
  const chosen: string[] = [];
  const used = new Set<string>();
  // Compare words only, so ideas that differ just by emoji or punctuation count as the same.
  const key = ideaKey;
  for (const allowSeen of [false, true]) {
    const cursors = pools.map(() => 0);
    let progressed = true;
    while (chosen.length < count && progressed) {
      progressed = false;
      pools.forEach((pool, i) => {
        while (chosen.length < count && (cursors[i] ?? 0) < pool.length) {
          const idea = pool[cursors[i]!++] as string;
          if (used.has(key(idea)) || (!allowSeen && seen.has(key(idea)))) continue;
          used.add(key(idea));
          chosen.push(idea);
          progressed = true;
          break;
        }
      });
    }
    if (chosen.length >= count) break;
  }
  return chosen;
}

export function surpriseTopic(random: Random = Math.random): string {
  return pick(TRENDING_TOPICS, random);
}

function topicPools(topic: NormalizedTopic, random: Random): { pools: string[][]; domain: Domain | null } {
  const domain = classifyTopic(topic.text);
  const generic = shuffle(expand(TOPIC_TEMPLATES, { topic, domain, random }), random);
  if (!domain) return { pools: [generic], domain };
  const specific = shuffle(expand(domain.templates, { topic, domain, random }), random);
  return { pools: [specific, generic], domain };
}

export function generateIdeas(req: IdeaRequest): IdeaResult {
  const random = req.random ?? Math.random;
  const count = req.count ?? DEFAULT_COUNT;
  const seen = new Set([...(req.seen ?? [])].map(ideaKey));

  if (req.mode === "starters") {
    const pool = shuffle(expand(STARTER_TEMPLATES, { random }), random);
    return { items: interleave([pool], count, seen), topic: null, domain: null };
  }

  const typed = req.topic?.trim();
  if (typed || req.category === "random") {
    const topic = normalizeTopic(typed || surpriseTopic(random));
    const { pools, domain } = topicPools(topic, random);
    return { items: interleave(pools, count, seen), topic: topic.text, domain: domain?.id ?? null };
  }

  const category = CATEGORY_TEMPLATES[req.category ?? ""] ?? CATEGORY_TEMPLATES.random!;
  const handwritten = shuffle(expand(category.templates, { random }), random);
  const related = category.domains
    .map((id) => getDomain(id))
    .filter((d): d is Domain => Boolean(d))
    .map((domain) => shuffle(expand(domain.templates, { domain, random }), random));
  return { items: interleave([handwritten, ...related], count, seen), topic: null, domain: null };
}
