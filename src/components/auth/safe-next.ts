/**
 * Only allow same-site relative redirects. Parses with the URL spec (which strips
 * tabs/newlines and normalises backslashes) and requires the origin to stay put,
 * so tricks like "//evil.com", "/\\evil.com" or "/\t/evil.com" are rejected.
 */
export function safeNext(raw: string | null | undefined, fallback = "/home"): string {
  if (!raw || !raw.startsWith("/") || /[\u0000-\u001f\\]/.test(raw)) return fallback;
  try {
    const base = "http://lowkie.invalid";
    const url = new URL(raw, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
