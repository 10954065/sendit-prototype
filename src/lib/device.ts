/**
 * Anonymous per-phone ID for send rate limits. Many people share one network address
 * (school Wi-Fi, mobile carrier NAT), so limiting per address alone blocks whole campuses.
 * The cookie is random, httpOnly and holds nothing about the person; it is only ever used
 * hashed, as a rate-limit key.
 */
export const DEVICE_COOKIE = "lowkie_did";
/** 16 random bytes, base64url. */
export const DEVICE_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const DEVICE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

export function validDeviceId(value: string | null | undefined): string | null {
  return value && DEVICE_ID_PATTERN.test(value) ? value : null;
}
