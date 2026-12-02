/** Vector source of the Lowkie mark (512×512 box). Kept in sync with scripts/generate-icons.mjs. */
export const MARK = {
  size: 512,
  radius: 116,
  bubble:
    "M140 132H372A64 64 0 0 1 436 196V300A64 64 0 0 1 372 364H234L150 426C141 432 130 426 131 416L136 364A64 64 0 0 1 76 300V196A64 64 0 0 1 140 132Z",
  closedEye: "M166 262Q199 222 232 262",
  openEye: { cx: 318, cy: 248, r: 25 },
  smile: "M232 306Q266 326 300 300",
  sparkle: "M414 64C418 92 428 102 456 106C428 110 418 120 414 148C410 120 400 110 372 106C400 102 410 92 414 64Z",
} as const;
