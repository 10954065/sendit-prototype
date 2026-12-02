import { route } from "@/server/api";
import { requireApiViewer } from "@/server/auth/viewer";
import { exportAccountData } from "@/server/services/account";
import { enforce, RULES, scaled } from "@/server/services/rate-limit";

export const GET = route(async () => {
  const viewer = await requireApiViewer();
  await enforce(scaled(RULES.exportData), viewer.user.id);
  const data = await exportAccountData(viewer.user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="lowkie-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});
