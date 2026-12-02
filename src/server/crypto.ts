import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { hashSecret } from "./env";

export function hmac(value: string, purpose: string): string {
  return createHmac("sha256", `${purpose}:${hashSecret()}`).update(value).digest("hex");
}

/** Stable keyed hash of an IP for abuse controls. The raw IP is never stored. */
export function hashIp(ip: string): string {
  return hmac(ip, "ip");
}

/** Rotates daily so unique-visitor counts cannot be linked across days. */
export function dailyVisitorHash(ip: string, userAgent: string, date = new Date()): string {
  return hmac(`${ip}|${userAgent}|${date.toISOString().slice(0, 10)}`, "visitor");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function randomCode(length = 7): string {
  const bytes = randomBytes(length);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

/**
 * Compose tokens are embedded in the public send page. They prove the form was
 * rendered by us (and when), which defeats naive bots that POST directly.
 * Format: <issuedAtMs>.<recipientId>.<sig>
 */
export function issueComposeToken(recipientId: string, now = Date.now()): string {
  const payload = `${now}.${recipientId}`;
  return `${payload}.${hmac(payload, "compose").slice(0, 32)}`;
}

export type ComposeTokenCheck = "ok" | "invalid" | "too_fast" | "expired";

export function verifyComposeToken(
  token: string,
  recipientId: string,
  opts: { minAgeMs: number; maxAgeMs: number; now?: number },
): ComposeTokenCheck {
  const parts = token.split(".");
  if (parts.length !== 3) return "invalid";
  const [issued, rid, sig] = parts as [string, string, string];
  if (rid !== recipientId || !/^\d+$/.test(issued)) return "invalid";
  const expected = hmac(`${issued}.${rid}`, "compose").slice(0, 32);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "invalid";
  const age = (opts.now ?? Date.now()) - Number(issued);
  if (age < opts.minAgeMs) return "too_fast";
  if (age > opts.maxAgeMs) return "expired";
  return "ok";
}
