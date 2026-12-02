import { headers } from "next/headers";

/**
 * Serialises JSON-LD safely. User-generated text (answers, bios) can contain
 * "</script>", so every character that could close the tag or break the HTML
 * parser is replaced by its JSON unicode escape (the result is still valid JSON).
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/** Structured data for search engines (schema.org). Carries the CSP nonce. */
export async function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Escaped by safeJsonLd above: this never renders raw user HTML.
  return <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }} />;
}
