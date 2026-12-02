import { sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { generateQuestions, moderateText, suggestReplies } from "@/server/ai/service";
import { updateSettings } from "@/server/services/settings";
import { resetServerEnvCache } from "@/server/env";
import { createUser, resetVolatile } from "./helpers";

function groqReply(content: unknown, usage = { prompt_tokens: 100, completion_tokens: 50 }) {
  return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }], usage }), { status: 200 });
}

async function usageRows() {
  return (await getDb().execute(sql`SELECT feature, status, prompt_tokens, completion_tokens, estimated_cost_usd FROM ai_usage_logs ORDER BY created_at`)).rows as Array<Record<string, unknown>>;
}

describe("AI service (Groq mocked at the HTTP boundary)", () => {
  beforeEach(async () => {
    await resetVolatile();
    process.env.GROQ_API_KEY = "test-key";
    resetServerEnvCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
    resetServerEnvCache();
  });

  it("generates validated questions and logs usage + cost", async () => {
    const u = await createUser();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqReply({ questions: ["Q1?", "Q2?", "kys", "Q1?"] })));
    const r = await generateQuestions(u.id, "friendship");
    expect(r).toEqual({ items: ["Q1?", "Q2?"], source: "ai" });
    const logs = await usageRows();
    expect(logs[0]).toMatchObject({ feature: "questions", status: "ok", prompt_tokens: 100, completion_tokens: 50 });
    expect(Number(logs[0]?.estimated_cost_usd)).toBeGreaterThan(0);
  });

  it("never sends usernames or ids to the model", async () => {
    const u = await createUser("secretname");
    const fetchMock = vi.fn().mockResolvedValue(groqReply({ replies: ["haha true", "no comment 😌"] }));
    vi.stubGlobal("fetch", fetchMock);
    await suggestReplies(u.id, "do you like anyone?", "witty");
    const body = String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body);
    expect(body).not.toContain(u.username);
    expect(body).not.toContain(u.id);
    expect(body).toContain("do you like anyone?");
  });

  it("falls back to labelled curated picks when AI fails, and reports reply errors honestly", async () => {
    const u = await createUser();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    const r = await generateQuestions(u.id, "funny");
    expect(r.source).toBe("curated");
    expect(r.items.length).toBeGreaterThan(0);
    await expect(suggestReplies(u.id, "hi", "funny")).rejects.toMatchObject({ code: "upstream" });
  });

  it("stops calling the API when the daily budget is spent or AI is disabled", async () => {
    const u = await createUser();
    const fetchMock = vi.fn().mockResolvedValue(groqReply({ questions: ["Q?"] }));
    vi.stubGlobal("fetch", fetchMock);
    await updateSettings({ aiDailyBudgetUsd: 0 }, u.id);
    expect((await generateQuestions(u.id, "random")).source).toBe("curated");
    await updateSettings({ aiDailyBudgetUsd: 5, aiEnabled: false }, u.id);
    expect((await generateQuestions(u.id, "random")).source).toBe("curated");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("moderation returns a validated verdict, or null when output is invalid or AI is unconfigured", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqReply({ flagged: true, categories: ["threat"], severity: "high", messageType: "other" })));
    expect(await moderateText("I will find you")).toMatchObject({ severity: "high", categories: ["threat"] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(groqReply({ nonsense: true })));
    expect(await moderateText("hello")).toBeNull();
    delete process.env.GROQ_API_KEY;
    resetServerEnvCache();
    expect(await moderateText("hello")).toBeNull();
  });
});
