import "server-only";
import { APP_NAME } from "@/lib/constants";
import { serverEnv } from "./env";
import { log } from "./log";

export interface EmailMessage {
  to: string;
  subject: string;
  heading: string;
  body: string;
  actionLabel: string;
  actionUrl: string;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

export function renderEmailHtml(m: EmailMessage): string {
  return `<!doctype html><html><body style="margin:0;background:#FFF6EA;font-family:Arial,Helvetica,sans-serif;color:#16121F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:#ffffff;border-radius:24px;padding:32px">
<tr><td><div style="font-size:22px;font-weight:800;color:#FF5B37">${APP_NAME}</div>
<h1 style="font-size:24px;margin:24px 0 8px">${escapeHtml(m.heading)}</h1>
<p style="font-size:16px;line-height:1.5;color:#4b4357">${escapeHtml(m.body)}</p>
<p style="margin:28px 0"><a href="${escapeHtml(m.actionUrl)}" style="background:#FF5B37;color:#16121F;font-weight:700;text-decoration:none;padding:14px 22px;border-radius:999px;display:inline-block">${escapeHtml(m.actionLabel)}</a></p>
<p style="font-size:13px;color:#8a8296">If you didn't request this, you can ignore this email.</p>
</td></tr></table></td></tr></table></body></html>`;
}

/**
 * Sends via Resend's HTTP API when RESEND_API_KEY is configured. Otherwise logs
 * the action link (development only) so flows remain testable without email.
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
      text: `${m.heading}\n\n${m.body}\n\n${m.actionLabel}: ${m.actionUrl}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    log.error("email.send_failed", new Error(`Resend responded ${res.status}`), { subject: m.subject });
    throw new Error("We couldn't send the email. Please try again.");
  }
}
