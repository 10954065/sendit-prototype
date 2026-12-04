import { LIMITS } from "./constants";

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

export interface ExpiryInfo {
  /** Compact countdown for tiles, e.g. "45h left". */
  short: string;
  /** Sentence fragment, e.g. "in 45 hours". */
  long: string;
  /** Under `LIMITS.messageExpiringSoonHours`: warn more loudly. */
  soon: boolean;
}

/** Countdown for a message that disappears at `expiresAt` (null = kept, no countdown). */
export function expiryInfo(expiresAt: string | null, now = Date.now()): ExpiryInfo | null {
  if (!expiresAt) return null;
  const left = Math.max(0, new Date(expiresAt).getTime() - now);
  const soon = left < LIMITS.messageExpiringSoonHours * HOUR;
  if (left >= HOUR) {
    const h = Math.floor(left / HOUR);
    return { short: `${h}h left`, long: `in ${h} hour${h === 1 ? "" : "s"}`, soon };
  }
  const m = Math.max(1, Math.ceil(left / MINUTE));
  return { short: `${m}m left`, long: `in ${m} minute${m === 1 ? "" : "s"}`, soon };
}
