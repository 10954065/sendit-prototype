import { NextRequest } from "next/server";
import { z } from "zod";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, isSameOrigin, parseJson, route } from "@/server/api";
import { ApiError } from "@/server/errors";
import { cn, displayHost, initials, newNonce, publicAppUrl, sendLink, timeAgo } from "@/lib/utils";
import { renderEmailHtml, sendEmail } from "@/server/email";
import { log } from "@/server/log";

const req = (method: string, headers: Record<string, string> = {}, body?: string) =>
  new NextRequest("http://localhost:3747/api/x", { method, headers, body });
const ctx = { params: Promise.resolve({}) };

describe("route wrapper", () => {
  it("blocks cross-site mutations but allows same-origin and safe methods", async () => {
    const h = route(async () => Response.json({ ok: true }));
    expect((await h(req("POST", { origin: "https://evil.example" }), ctx)).status).toBe(403);
    expect((await h(req("POST", { origin: "http://localhost:3747", host: "localhost:3747" }), ctx)).status).toBe(200);
    expect((await h(req("POST", { "sec-fetch-site": "same-origin" }), ctx)).status).toBe(200);
    expect((await h(req("POST"), ctx)).status).toBe(403);
    expect((await h(req("GET", { origin: "https://evil.example" }), ctx)).status).toBe(200);
  });

  it("maps ApiError, ZodError and unknown errors to a consistent envelope", async () => {
    const api = await route(async () => { throw new ApiError(418, "teapot", "short and stout"); })(req("GET"), ctx);
    expect(api.status).toBe(418);
    expect(await api.json()).toEqual({ success: false, data: null, error: { code: "teapot", message: "short and stout" } });
    const zod = await route(async () => { z.object({ a: z.string() }).parse({}); return new Response(); })(req("GET"), ctx);
    expect(zod.status).toBe(422);
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const boom = await route(async () => { throw new Error("secret internals"); })(req("GET"), ctx);
    expect(boom.status).toBe(500);
    expect(JSON.stringify(await boom.json())).not.toContain("secret internals");
    spy.mockRestore();
  });

  it("parses JSON bodies with a schema and rejects malformed JSON", async () => {
    await expect(parseJson(req("POST", {}, "{bad"), z.object({}))).rejects.toMatchObject({ status: 400 });
    expect(await parseJson(req("POST", {}, '{"a":"b"}'), z.object({ a: z.string() }))).toEqual({ a: "b" });
  });

  it("reads the client IP from proxy headers", () => {
    expect(clientIp(req("GET", { "x-forwarded-for": "41.66.1.2, 10.0.0.1" }))).toBe("41.66.1.2");
    expect(clientIp(req("GET", { "x-real-ip": "41.66.1.3" }))).toBe("41.66.1.3");
    // The platform-set header wins over a client-supplied X-Forwarded-For.
    expect(clientIp(req("GET", { "x-real-ip": "41.66.1.3", "x-forwarded-for": "6.6.6.6" }))).toBe("41.66.1.3");
    expect(clientIp(req("GET"))).toBe("0.0.0.0");
    expect(isSameOrigin(req("POST", { origin: "not a url" }))).toBe(false);
  });
});

describe("utils", () => {
  it("formats relative times", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(timeAgo("2026-12-02T11:59:50Z", now)).toBe("just now");
    expect(timeAgo("2026-12-02T11:55:00Z", now)).toMatch(/5 min/);
    expect(timeAgo(new Date("2026-11-30T12:00:00Z"), now)).toMatch(/2 days ago/);
  });
  it("builds links, initials and nonces", () => {
    expect(publicAppUrl()).toMatch(/^http/);
    expect(sendLink("ama")).toBe(`${publicAppUrl()}/send/ama`);
    expect(displayHost()).not.toMatch(/^https?:/);
    expect(initials("Ama Serwaa Mensah")).toBe("AS");
    expect(initials("")).toBe("?");
    expect(newNonce()).toMatch(/^[a-z0-9]{16,32}$/);
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});

describe("email", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RESEND_API_KEY;
  });
  const msg = { to: "a@b.co", subject: "Hi", heading: "Hello", body: "Body", actionLabel: "Go", actionUrl: "https://x.y" };

  it("logs instead of sending when no provider is configured", async () => {
    const info = vi.spyOn(log, "info").mockImplementation(() => undefined);
    await sendEmail(msg);
    expect(info).toHaveBeenCalledWith("email.dev_outbox", expect.objectContaining({ subject: "Hi" }));
    info.mockRestore();
  });

  it("sends through Resend when configured and surfaces failures", async () => {
    vi.resetModules();
    process.env.RESEND_API_KEY = "re_test";
    const { resetServerEnvCache } = await import("@/server/env");
    resetServerEnvCache();
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const mod = await import("@/server/email");
    await mod.sendEmail(msg);
    expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({ method: "POST" }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(mod.sendEmail(msg)).rejects.toThrow(/couldn't send/i);
    resetServerEnvCache();
    expect(renderEmailHtml(msg)).toContain("Lowkie");
  });
});
