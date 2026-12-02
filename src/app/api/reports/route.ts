import { after } from "next/server";
import { clientIp, ok, parseJson, route } from "@/server/api";
import { getViewer } from "@/server/auth/viewer";
import { hashIp } from "@/server/crypto";
import { createReport } from "@/server/services/moderation";
import { assessReport } from "@/server/services/moderation-pipeline";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";
import { reportSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const viewer = await getViewer();
  if (viewer) await enforce(scaled(RULES.reportsPerUser), viewer.user.id);
  else await enforce(scaled(RULES.reportsPerIp), hashIp(clientIp(req)));
  const input = await parseJson(req, reportSchema);
  const report = await createReport({ reporterId: viewer?.user.id ?? null, ...input });
  after(() => assessReport(report.id, report.snapshot));
  return ok({ reported: true }, { status: 201 });
});
