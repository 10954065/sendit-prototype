import { describe, expect, it } from "vitest";
import { safeJsonLd } from "@/components/seo/json-ld";

describe("safeJsonLd (structured data XSS guard)", () => {
  const evil = { text: "</script><script>alert(1)</script> & <b>bold</b>" };

  it("never emits characters that can close the script tag or start markup", () => {
    const out = safeJsonLd(evil);
    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(out).not.toContain("&");
  });

  it("still round-trips to the exact original data", () => {
    expect(JSON.parse(safeJsonLd(evil))).toEqual(evil);
  });
});
