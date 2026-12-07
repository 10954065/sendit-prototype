import { afterEach, describe, expect, it, vi } from "vitest";
import { renderEmailHtml, renderEmailText } from "@/server/email";
import { passwordChangedTemplate, resetPasswordTemplate, verifyEmailTemplate, welcomeTemplate } from "@/server/email-templates";

const all = {
  verify: verifyEmailTemplate("https://lowkie.link/api/auth/verify-email?token=abc&callbackURL=%2Fonboarding"),
  welcome: welcomeTemplate(),
  reset: resetPasswordTemplate("https://lowkie.link/reset-password?token=xyz"),
  changed: passwordChangedTemplate(),
};

describe("email templates", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(Object.entries(all))("%s renders in the shared layout with a working button and a plain-text part", (_name, t) => {
    const m = { to: "a@b.co", ...t };
    const html = renderEmailHtml(m);
    const text = renderEmailText(m);
    expect(html).toContain("Lowkie");
    expect(html).toContain(t.heading.replace("'", "&#39;"));
    expect(html).toContain(t.actionUrl!.replace(/&/g, "&amp;"));
    expect(text).toContain(`${t.actionLabel}: ${t.actionUrl}`);
    // Lowkie has no inbox: no contact or reply address anywhere.
    expect(html + text).not.toMatch(/@lowkie\.(link|app)|mailto:/);
    expect(text).toContain("Replies aren't read");
  });

  it("keeps the verify link's query string intact (escaped once in HTML, raw in text)", () => {
    const m = { to: "a@b.co", ...all.verify };
    expect(renderEmailHtml(m)).toContain("token=abc&amp;callbackURL=%2Fonboarding");
    expect(renderEmailText(m)).toContain("token=abc&callbackURL=%2Fonboarding");
  });

  it("sends without a reply-to address", async () => {
    vi.resetModules();
    process.env.RESEND_API_KEY = "re_test";
    const { resetServerEnvCache } = await import("@/server/env");
    resetServerEnvCache();
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendEmail } = await import("@/server/email");
    await sendEmail({ to: "a@b.co", ...all.reset });
    const body = JSON.parse(fetchMock.mock.calls[0]![1].body as string);
    expect(body).not.toHaveProperty("reply_to");
    expect(body.subject).toBe("Reset your Lowkie password");
    expect(body.text).toContain("https://lowkie.link/reset-password?token=xyz");
    delete process.env.RESEND_API_KEY;
    resetServerEnvCache();
  });
});
