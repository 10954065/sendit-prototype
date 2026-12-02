import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { requirePageViewer } from "@/server/auth/viewer";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const viewer = await requirePageViewer("/onboarding");
  if (viewer.profile?.onboardedAt) redirect("/home");
  const { ref } = await searchParams;
  return (
    <div className="min-h-dvh px-safe pb-safe pt-safe">
      <div className="mx-auto flex h-16 max-w-md items-center"><Logo size={32} /></div>
      <main className="mx-auto max-w-md pb-12">
        <OnboardingFlow defaultName={viewer.user.name} referrer={ref ?? null} />
      </main>
    </div>
  );
}
