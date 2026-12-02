import { z } from "zod";
import { ok, parseJson, route } from "@/server/api";

const schema = z.object({ theme: z.enum(["system", "light", "dark"]) });

export const POST = route(async (req) => {
  const { theme } = await parseJson(req, schema);
  const res = ok({ theme });
  if (theme === "system") res.cookies.delete("lowkie-theme");
  else res.cookies.set("lowkie-theme", theme, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
  return res;
});
