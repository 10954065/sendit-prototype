/**
 * Fast, local, deterministic screening that runs on every message before any AI.
 * It only *flags* content (blur + queue for review); it never penalises accounts.
 */
export type HeuristicFlag = "threat" | "self_harm" | "sexual" | "harassment" | "spam" | "personal_info";
export type Severity = "none" | "low" | "medium" | "high";

export interface HeuristicResult {
  flags: HeuristicFlag[];
  severity: Severity;
}

const RULES: Array<{ flag: HeuristicFlag; severity: Severity; patterns: RegExp[] }> = [
  {
    flag: "threat",
    severity: "high",
    patterns: [
      /\b(i('| a)?m|i will|i'll|gonna|going to)\s+(kill|hurt|stab|shoot|beat|find)\s+(you|u)\b/i,
      /\b(you|u)('re| are)?\s+(dead|gonna die)\b/i,
      /\bwatch your back\b/i,
      /\bi know where (you|u) live\b/i,
    ],
  },
  {
    flag: "self_harm",
    severity: "high",
    patterns: [/\b(kill|hang|end)\s+(yo)?urself\b/i, /\bkys\b/i, /\bgo die\b/i],
  },
  {
    flag: "sexual",
    severity: "medium",
    patterns: [/\bsend (me )?(nudes|pics|noodz)\b/i, /\bnudes?\b/i, /\bsexting\b/i],
  },
  {
    flag: "harassment",
    severity: "medium",
    patterns: [/\b(you('re| are)|ur)\s+(so\s+)?(ugly|worthless|pathetic|disgusting|fat)\b/i, /\bnobody (likes|loves) (you|u)\b/i, /\bshut up\b.*\b(loser|idiot)\b/i],
  },
  {
    flag: "personal_info",
    severity: "low",
    patterns: [/\b\+?233\s?\d{2}\s?\d{3}\s?\d{4}\b/, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i],
  },
];

const ORDER: Severity[] = ["none", "low", "medium", "high"];
const max = (a: Severity, b: Severity): Severity => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

function looksLikeSpam(text: string): boolean {
  const links = text.match(/https?:\/\/|www\./gi)?.length ?? 0;
  if (links >= 2) return true;
  if (links >= 1 && /\b(earn|free|bonus|crypto|investment|giveaway|click)\b/i.test(text)) return true;
  if (/(.)\1{14,}/.test(text)) return true;
  return false;
}

export function screenText(text: string): HeuristicResult {
  const flags = new Set<HeuristicFlag>();
  let severity: Severity = "none";
  for (const rule of RULES) {
    if (rule.patterns.some((p) => p.test(text))) {
      flags.add(rule.flag);
      severity = max(severity, rule.severity);
    }
  }
  if (looksLikeSpam(text)) {
    flags.add("spam");
    severity = max(severity, "low");
  }
  return { flags: [...flags], severity };
}

/** Content that should be blurred in the inbox until the recipient chooses to view it. */
export function shouldBlur(severity: Severity): boolean {
  return severity === "medium" || severity === "high";
}
