import { RoleForm, SettingsForm } from "@/components/admin/settings-form";
import { isAiConfigured } from "@/server/ai/groq";
import { requirePageRole } from "@/server/auth/viewer";
import { getSettings } from "@/server/services/settings";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requirePageRole(["admin"]);
  const settings = await getSettings();
  return (
    <div className="max-w-2xl space-y-8">
      <h1 className="text-3xl font-extrabold">Platform settings</h1>
      <SettingsForm initial={settings} aiConfigured={isAiConfigured()} />
      <section className="space-y-3">
        <h2 className="font-display text-lg font-extrabold">Staff roles</h2>
        <RoleForm />
      </section>
    </div>
  );
}
