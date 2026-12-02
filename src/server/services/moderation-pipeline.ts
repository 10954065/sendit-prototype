import "server-only";
import { screenText } from "@/lib/moderation/heuristics";
import { moderateText } from "@/server/ai/service";
import { log } from "@/server/log";
import { applyModerationVerdict } from "./messages";
import { attachAiAssessment, autoFlagMessage } from "./moderation";

/**
 * Runs after the sender already got their response (via next/server `after`).
 * AI only flags/holds content for human review; it never penalises accounts.
 */
export async function moderateDeliveredMessage(messageId: string, body: string): Promise<void> {
  try {
    const heuristic = screenText(body);
    const verdict = await moderateText(body);
    if (verdict) {
      const { held } = await applyModerationVerdict(messageId, verdict);
      if (held) await autoFlagMessage(messageId, body, verdict.categories, verdict.model);
      return;
    }
    if (heuristic.severity === "high") {
      await autoFlagMessage(messageId, body, heuristic.flags, "heuristic");
    }
  } catch (error) {
    log.error("moderation.pipeline_failed", error, { messageId });
  }
}

export async function assessReport(reportId: string, snapshot: string): Promise<void> {
  try {
    const verdict = await moderateText(snapshot);
    const h = screenText(snapshot);
    await attachAiAssessment(
      reportId,
      verdict
        ? { flagged: verdict.flagged, categories: verdict.categories, severity: verdict.severity, model: verdict.model }
        : { flagged: h.severity !== "none", categories: h.flags, severity: h.severity, model: "heuristic" },
    );
  } catch (error) {
    log.error("moderation.report_assessment_failed", error, { reportId });
  }
}
