import "server-only";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { appUrl, serverEnv } from "./env";
import { log } from "./log";

/**
 * Every email Lowkie sends goes through this one branded layout (see email-templates.ts
 * for the individual emails). Plain strings in, escaped HTML + a plain-text part out.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  /** Small label above the heading, e.g. "Security notice". */
  kicker?: string;
  /** Preview text shown after the subject in most inbox lists. */
  preheader?: string;
  heading: string;
  /** Paragraphs separated by blank lines ("\n\n"). */
  body: string;
  actionLabel?: string;
  actionUrl?: string;
  /** Small print under the button (expiry, "didn't ask for this?"). */
  note?: string;
}

const C = {
  cream: "#FFF6EA",
  ink: "#16121F",
  muted: "#5B5266",
  faint: "#8A8296",
  coral: "#FF5B37",
  lime: "#C8F560",
  line: "#EADFD1",
};
const DISPLAY = "'Bricolage Grotesque','Arial Black',Arial,Helvetica,sans-serif";
const BODY = "Figtree,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

function paragraphs(body: string): string {
  return body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 14px;font-family:${BODY};font-size:16px;line-height:1.55;color:${C.muted}">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function button(label: string, url: string): string {
  const href = escapeHtml(url);
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 8px"><tr>
<td bgcolor="${C.coral}" style="border:2px solid ${C.ink};border-radius:999px;mso-padding-alt:14px 26px">
<a href="${href}" target="_blank" style="display:inline-block;padding:14px 26px;font-family:${DISPLAY};font-size:16px;font-weight:800;color:${C.ink};text-decoration:none;border-radius:999px">${escapeHtml(label)} &rarr;</a>
</td></tr></table>
<p style="margin:14px 0 0;font-family:${BODY};font-size:12px;line-height:1.5;color:${C.faint}">Button not working? Copy this link into your browser:<br>
<a href="${href}" style="color:${C.ink};word-break:break-all">${href}</a></p>`;
}

export function renderEmailHtml(m: EmailMessage): string {
  const site = appUrl();
  const host = escapeHtml(site.replace(/^https?:\/\//, ""));
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(m.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${C.cream};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(m.preheader ?? m.body.split("\n")[0] ?? "")}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.cream}" style="background:${C.cream}"><tr><td align="center" style="padding:28px 14px 36px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 6px 18px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:middle"><img src="${escapeHtml(site)}/icons/icon-96.png" width="40" height="40" alt="" style="display:block;border-radius:12px;border:0"></td>
    <td style="vertical-align:middle;padding-left:10px;font-family:${DISPLAY};font-size:22px;font-weight:800;letter-spacing:-0.5px;color:${C.ink}">${APP_NAME}</td>
  </tr></table>
</td></tr>
<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border:2px solid ${C.ink};border-bottom-width:6px;border-radius:28px;padding:30px 28px 28px">
  ${m.kicker ? `<span style="display:inline-block;background:${C.lime};border:2px solid ${C.ink};border-radius:999px;padding:4px 12px;font-family:${BODY};font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:${C.ink}">${escapeHtml(m.kicker)}</span>` : ""}
  <h1 style="margin:${m.kicker ? "18px" : "0"} 0 14px;font-family:${DISPLAY};font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-0.6px;color:${C.ink}">${escapeHtml(m.heading)}</h1>
  ${paragraphs(m.body)}
  ${m.actionLabel && m.actionUrl ? button(m.actionLabel, m.actionUrl) : ""}
  ${m.note ? `<p style="margin:22px 0 0;padding-top:16px;border-top:1px solid ${C.line};font-family:${BODY};font-size:13px;line-height:1.5;color:${C.faint}">${escapeHtml(m.note)}</p>` : ""}
</td></tr>
<tr><td align="center" style="padding:22px 12px 0;font-family:${BODY};font-size:12px;line-height:1.6;color:${C.faint}">
  <span style="font-family:${DISPLAY};font-weight:800;color:${C.ink}">${escapeHtml(APP_TAGLINE)}</span><br>
  This is an automatic email from ${APP_NAME}. Replies aren't read.<br>
  <a href="${escapeHtml(site)}" style="color:${C.faint}">${host}</a> &middot; <a href="${escapeHtml(site)}/privacy" style="color:${C.faint}">Privacy</a> &middot; <a href="${escapeHtml(site)}/terms" style="color:${C.faint}">Terms</a>
</td></tr>
</table></td></tr></table>
</body></html>`;
}

export function renderEmailText(m: EmailMessage): string {
  return [
    m.heading,
    "",
    m.body,
    ...(m.actionLabel && m.actionUrl ? ["", `${m.actionLabel}: ${m.actionUrl}`] : []),
    ...(m.note ? ["", m.note] : []),
    "",
    "—",
    `${APP_NAME} · ${APP_TAGLINE}`,
    "This is an automatic email. Replies aren't read.",
    appUrl(),
  ].join("\n");
}

/**
 * Sends via Resend's HTTP API when RESEND_API_KEY is configured. Otherwise logs
 * the action link (development only) so flows remain testable without email.
 * Sent from a no-reply address: Lowkie has no inbox.
 */
export async function sendEmail(m: EmailMessage): Promise<void> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") {
      log.warn("email.not_configured", { subject: m.subject });
    } else {
      log.info("email.dev_outbox", { subject: m.subject, actionUrl: m.actionUrl });
    }
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [m.to],
      subject: m.subject,
      html: renderEmailHtml(m),
      text: renderEmailText(m),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    log.error("email.send_failed", new Error(`Resend responded ${res.status}`), { subject: m.subject });
    throw new Error("We couldn't send the email. Please try again.");
  }
}
