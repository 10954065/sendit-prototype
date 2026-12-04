/**
 * What this tab already knows about the inbox that the server-rendered page may not yet.
 *
 * The router keeps recently visited pages for a short while (next.config `staleTimes`) so
 * switching tabs is instant. A remembered inbox page could then still show a message as
 * sealed after you opened it, or show one you just deleted. These sets correct that on the
 * next render. They live only in memory and reset on a full reload, when the server is
 * fresh anyway.
 */
const opened = new Set<string>();
const gone = new Set<string>();

export function markOpened(id: string): void {
  opened.add(id);
}

export function wasOpened(id: string): boolean {
  return opened.has(id);
}

export function markGone(id: string): void {
  gone.add(id);
}

export function isGone(id: string): boolean {
  return gone.has(id);
}
