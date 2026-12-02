import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Groq client", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.GROQ_API_KEY = "test-key";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GROQ_API_KEY;
  });

  async function load() {
    return import("@/server/ai/groq");
  }

  it("sends a JSON-mode request with the key server-side and parses output", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { chatJson } = await load();
    const res = await chatJson({ model: "openai/gpt-oss-20b", system: "s", user: "u", maxTokens: 50, temperature: 0 });
    expect(res.json).toEqual({ ok: true });
    expect(res.promptTokens).toBe(10);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    const body = JSON.parse(String(init.body)) as { response_format: unknown; max_completion_tokens: number };
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.max_completion_tokens).toBe(50);
  });

  it.each([
    [429, "rate_limited"],
    [401, "auth"],
    [500, "upstream"],
  ])("maps HTTP %i to %s", async (status, code) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status })));
    const { chatJson } = await load();
    await expect(chatJson({ model: "m", system: "s", user: "u", maxTokens: 5, temperature: 0 })).rejects.toMatchObject({ code });
  });

  it("maps timeouts and malformed output", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Object.assign(new Error("t"), { name: "TimeoutError" })));
    const { chatJson } = await load();
    await expect(chatJson({ model: "m", system: "s", user: "u", maxTokens: 5, temperature: 0 })).rejects.toMatchObject({ code: "timeout" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 })));
    await expect(chatJson({ model: "m", system: "s", user: "u", maxTokens: 5, temperature: 0 })).rejects.toMatchObject({ code: "invalid_output" });
  });

  it("refuses to run without a key", async () => {
    delete process.env.GROQ_API_KEY;
    const { chatJson } = await load();
    await expect(chatJson({ model: "m", system: "s", user: "u", maxTokens: 5, temperature: 0 })).rejects.toMatchObject({ code: "not_configured" });
  });
});
