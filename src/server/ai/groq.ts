import "server-only";
import { serverEnv } from "@/server/env";

export const DEFAULT_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_MODERATION_MODEL = "openai/gpt-oss-20b";

/** USD per 1M tokens [input, output]. Unknown models fall back to the 120B price (conservative). */
const PRICES: Record<string, [number, number]> = {
  "openai/gpt-oss-20b": [0.17, 0.36],
  "openai/gpt-oss-120b": [0.33, 0.71],
  "openai/gpt-oss-safeguard-20b": [0.17, 0.36],
};

export function estimateCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  const [inP, outP] = PRICES[model] ?? [0.33, 0.71];
  return (promptTokens * inP + completionTokens * outP) / 1_000_000;
}

export type AiErrorCode = "not_configured" | "timeout" | "rate_limited" | "auth" | "upstream" | "invalid_output" | "budget" | "disabled";

export class AiError extends Error {
  constructor(readonly code: AiErrorCode, message: string) {
    super(message);
    this.name = "AiError";
  }
}

export interface ChatJsonRequest {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  temperature: number;
  timeoutMs?: number;
}

export interface ChatJsonResponse {
  json: unknown;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
}

export function isAiConfigured(): boolean {
  return Boolean(serverEnv().GROQ_API_KEY);
}

/** Calls Groq's OpenAI-compatible chat completions endpoint in JSON mode. Server-only. */
export async function chatJson(req: ChatJsonRequest): Promise<ChatJsonResponse> {
  const env = serverEnv();
  if (!env.GROQ_API_KEY) throw new AiError("not_configured", "AI is not configured.");
  const base = (env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1").replace(/\/$/, "");
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: req.model,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.user },
        ],
        temperature: req.temperature,
        max_completion_tokens: req.maxTokens,
        response_format: { type: "json_object" },
        ...(req.model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
      }),
      signal: AbortSignal.timeout(req.timeoutMs ?? 12_000),
    });
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new AiError("timeout", "The AI took too long to respond.");
    throw new AiError("upstream", "Couldn't reach the AI service.");
  }
  if (res.status === 401 || res.status === 403) throw new AiError("auth", "AI credentials were rejected.");
  if (res.status === 429) throw new AiError("rate_limited", "The AI service is busy. Try again shortly.");
  if (!res.ok) throw new AiError("upstream", `AI service error (${res.status}).`);

  const payload = (await res.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  } | null;
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) throw new AiError("invalid_output", "The AI returned an empty response.");
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    throw new AiError("invalid_output", "The AI returned malformed output.");
  }
  return {
    json,
    promptTokens: payload?.usage?.prompt_tokens ?? 0,
    completionTokens: payload?.usage?.completion_tokens ?? 0,
    latencyMs: Date.now() - started,
  };
}
