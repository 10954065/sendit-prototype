import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { LIMITS, MESSAGE_CATEGORIES, type MessageCategory } from "@/lib/constants";
import { screenText, type Severity } from "@/lib/moderation/heuristics";
import { getDb } from "@/server/db";
import { aiUsageLogs } from "@/server/db/schema";
import { serverEnv } from "@/server/env";
import { log } from "@/server/log";
import { getSettings } from "@/server/services/settings";
import { hit, scaled } from "@/server/services/rate-limit";
import { CURATED_QUESTIONS, CURATED_STARTERS } from "./fallbacks";
import { AiError, chatJson, DEFAULT_MODEL, DEFAULT_MODERATION_MODEL, estimateCostUsd, type ChatJsonRequest } from "./groq";
import { MODERATION_PROMPT, QUESTION_PROMPT, REPLY_PROMPT, STARTER_PROMPT } from "./prompts";

export type AiFeature = "questions" | "starters" | "reply" | "moderation";

export interface AiTextResult {
  items: string[];
  source: "ai" | "curated";
  notice?: string;
}

async function resolveModel(kind: "general" | "moderation"): Promise<string> {
  const settings = await getSettings();
  const env = serverEnv();
  if (kind === "moderation") return settings.aiModerationModel || env.GROQ_MODERATION_MODEL || DEFAULT_MODERATION_MODEL;
  return settings.aiModel || env.GROQ_MODEL || DEFAULT_MODEL;
}

async function spentTodayUsd(): Promise<number> {
  const r = await getDb().execute<{ total: string | null }>(
    sql`SELECT sum(estimated_cost_usd) AS total FROM ai_usage_logs WHERE created_at >= date_trunc('day', now())`,
  );
  return Number(r.rows[0]?.total ?? 0);
}

async function logUsage(entry: {
  userId: string | null;
  feature: AiFeature;
  model: string;
  status: string;
  promptTokens?: number;
  completionTokens?: number;
  latencyMs?: number;
  errorCode?: string;
}): Promise<void> {
  const cost = estimateCostUsd(entry.model, entry.promptTokens ?? 0, entry.completionTokens ?? 0);
  await getDb()
    .insert(aiUsageLogs)
    .values({
      userId: entry.userId,
      feature: entry.feature,
      model: entry.model,
      status: entry.status,
      promptTokens: entry.promptTokens ?? 0,
      completionTokens: entry.completionTokens ?? 0,
      latencyMs: entry.latencyMs ?? 0,
      estimatedCostUsd: cost.toFixed(8),
      errorCode: entry.errorCode,
    })
    .catch((e: unknown) => log.error("ai.usage_log_failed", e));
}

/** Runs one guarded AI call: feature flag, budget, timeout, usage logging, schema validation. */
async function run<T>(
  feature: AiFeature,
  userId: string | null,
  kind: "general" | "moderation",
  req: Omit<ChatJsonRequest, "model">,
  schema: z.ZodType<T>,
): Promise<T> {
  const settings = await getSettings();
  if (!settings.aiEnabled || (feature === "moderation" && !settings.aiModerationEnabled)) {
    throw new AiError("disabled", "AI features are turned off.");
  }
  const model = await resolveModel(kind);
  if ((await spentTodayUsd()) >= settings.aiDailyBudgetUsd) {
    await logUsage({ userId, feature, model, status: "budget", errorCode: "budget" });
    throw new AiError("budget", "AI is resting for today. Try again tomorrow.");
  }
  try {
    const res = await chatJson({ ...req, model });
    const parsed = schema.safeParse(res.json);
    if (!parsed.success) {
      await logUsage({ userId, feature, model, status: "error", errorCode: "invalid_output", promptTokens: res.promptTokens, completionTokens: res.completionTokens, latencyMs: res.latencyMs });
      throw new AiError("invalid_output", "The AI returned something unexpected.");
    }
    await logUsage({ userId, feature, model, status: "ok", promptTokens: res.promptTokens, completionTokens: res.completionTokens, latencyMs: res.latencyMs });
    return parsed.data;
  } catch (error) {
    if (error instanceof AiError && error.code !== "invalid_output") {
      await logUsage({ userId, feature, model, status: "error", errorCode: error.code });
    }
    throw error;
  }
}

const nonce = () => Math.random().toString(36).slice(2, 8);

/** Removes anything our own heuristics would flag, trims and de-duplicates. */
export function sanitizeSuggestions(items: string[], maxLen: number): string[] {
  const seen = new Set<string>();
  return items
    .map((s) => s.replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, ""))
    .filter((s) => s.length > 0 && s.length <= maxLen && screenText(s).severity === "none")
    .filter((s) => (seen.has(s.toLowerCase()) ? false : (seen.add(s.toLowerCase()), true)));
}

function curated(items: string[], error: unknown): AiTextResult {
  const notice = error instanceof AiError && error.code === "budget"
    ? "AI is resting for today. Here are some Lowkie picks."
    : "AI is unavailable right now. Here are some Lowkie picks.";
  return { items: [...items].sort(() => Math.random() - 0.5).slice(0, 5), source: "curated", notice };
}

export async function generateQuestions(userId: string, category: string): Promise<AiTextResult> {
  try {
    const out = await run("questions", userId, "general", { system: QUESTION_PROMPT.system, user: QUESTION_PROMPT.user(category, nonce()), maxTokens: 700, temperature: 0.95 }, z.object({ questions: z.array(z.string()).min(1).max(10) }));
    const items = sanitizeSuggestions(out.questions, 140).slice(0, 5);
    if (items.length === 0) throw new AiError("invalid_output", "No usable questions");
    return { items, source: "ai" };
  } catch (error) {
    log.warn("ai.questions_fallback", { code: error instanceof AiError ? error.code : "unknown" });
    return curated(CURATED_QUESTIONS[category] ?? CURATED_QUESTIONS.random ?? [], error);
  }
}

export async function generateStarters(userId: string): Promise<AiTextResult> {
  try {
    const out = await run("starters", userId, "general", { system: STARTER_PROMPT.system, user: STARTER_PROMPT.user(nonce()), maxTokens: 600, temperature: 1 }, z.object({ prompts: z.array(z.string()).min(1).max(10) }));
    const items = sanitizeSuggestions(out.prompts, 120).slice(0, 5);
    if (items.length === 0) throw new AiError("invalid_output", "No usable prompts");
    return { items, source: "ai" };
  } catch (error) {
    log.warn("ai.starters_fallback", { code: error instanceof AiError ? error.code : "unknown" });
    return curated(CURATED_STARTERS, error);
  }
}

/** Reply suggestions have no curated fallback; errors surface so the UI can say so honestly. */
export async function suggestReplies(userId: string, message: string, style: string, draft?: string): Promise<string[]> {
  const out = await run("reply", userId, "general", { system: REPLY_PROMPT.system, user: REPLY_PROMPT.user(message, style, draft), maxTokens: 900, temperature: 0.9 }, z.object({ replies: z.array(z.string()).min(1).max(6) }));
  const items = sanitizeSuggestions(out.replies, LIMITS.answerMax).slice(0, 3);
  if (items.length === 0) throw new AiError("invalid_output", "No usable suggestions. Try a different style.");
  return items;
}

const moderationSchema = z.object({
  flagged: z.boolean(),
  categories: z.array(z.string()).max(10),
  severity: z.enum(["none", "low", "medium", "high"]),
  messageType: z.string().optional(),
});

export interface ModerationVerdict {
  flagged: boolean;
  categories: string[];
  severity: Severity;
  messageType: MessageCategory | null;
  model: string;
}

/** AI-assisted classification. Returns null when AI is unavailable (heuristics still apply). */
export async function moderateText(text: string): Promise<ModerationVerdict | null> {
  try {
    // Public endpoints trigger this, so it shares a global per-minute budget; over budget,
    // callers fall back to the free heuristics.
    const budget = await hit(scaled({ name: "ai:moderation", limit: 120, windowSeconds: 60 }), "global");
    if (!budget.allowed) return null;
    const model = await resolveModel("moderation");
    const out = await run("moderation", null, "moderation", { system: MODERATION_PROMPT.system, user: MODERATION_PROMPT.user(text), maxTokens: 400, temperature: 0 }, moderationSchema);
    const type = (MESSAGE_CATEGORIES as readonly string[]).includes(out.messageType ?? "") ? (out.messageType as MessageCategory) : null;
    return { flagged: out.flagged, categories: out.categories, severity: out.severity, messageType: type, model };
  } catch (error) {
    if (!(error instanceof AiError) || !["not_configured", "disabled"].includes(error.code)) {
      log.warn("ai.moderation_unavailable", { code: error instanceof AiError ? error.code : "unknown" });
    }
    return null;
  }
}
