import { describe, expect, it } from "vitest";
import { safeNext } from "@/components/auth/safe-next";

const TAB = String.fromCharCode(9);
const LF = String.fromCharCode(10);
const CR = String.fromCharCode(13);
const BACKSLASH = String.fromCharCode(92);

describe("safeNext (open-redirect guard)", () => {
  it.each([
    ["//evil.com", "/home"],
    ["https://evil.com", "/home"],
    [`/${BACKSLASH}evil.com`, "/home"],
    [`/${TAB}/evil.com`, "/home"],
    [`/${LF}/evil.com`, "/home"],
    [`/${CR}//evil.com`, "/home"],
    [null, "/home"],
    ["", "/home"],
    ["/inbox?x=1", "/inbox?x=1"],
    ["/a/../b#c", "/b#c"],
  ])("%j → %s", (input, out) => {
    expect(safeNext(input)).toBe(out);
  });
});
