"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MainButton } from "@eventorch/ui/lib/button";
import { useTour } from "@eventorch/ui/hooks";
import { useSession } from "@/lib/session";
import { CreateEventChooserView } from "@/modules/events";
import { useCompleteOnboardingMutation } from "../../services/onboarding.service";
import { PLANNER_TOUR_STEPS } from "../../tour/planner-tour-steps";
import { QuickStartPrompts } from "../../_components/quick-start-prompts";
import { requiredPublicEnv } from "@/lib/env";

const PORTAL_URL = requiredPublicEnv(
  "NEXT_PUBLIC_PORTAL_URL",
  process.env.NEXT_PUBLIC_PORTAL_URL,
);
const VENDOR_URL = requiredPublicEnv(
  "NEXT_PUBLIC_VENDOR_URL",
  process.env.NEXT_PUBLIC_VENDOR_URL,
);

// First screen a new planner sees after signing up. Clients and vendors are
// redirected straight to their own portal (they don't onboard as planners);
// planners get a quick-start prompt picker plus the "create your first
// event" flow, with a skip option that still marks onboarding complete so
// they aren't shown this screen again.
export function OnboardingSetup() {
  const router = useRouter();
  const { data: session } = useSession();
  const { start } = useTour({ showProgress: true });
  const completeOnboarding = useCompleteOnboardingMutation();

  const [initialPrompt, setInitialPrompt] = useState<string | undefined>();

  const userType = session?.user?.userType ?? null;

  useEffect(() => {
    if (userType === "CLIENT") {
      window.location.href = PORTAL_URL;
    } else if (userType === "VENDOR") {
      window.location.href = VENDOR_URL;
    }
  }, [userType]);

  const finishOnboarding = async () => {
    try {
      await completeOnboarding.mutateAsync({ userType: userType ?? "PLANNER" });
    } catch {
      // non-blocking
    }
  };

  const handleCreated = async (eventSlug: string) => {
    await finishOnboarding();
    router.push(`/events/${eventSlug}/overview?onboarding=1`);
  };

  const handleSkip = async () => {
    await finishOnboarding();
    router.push("/events");
    setTimeout(() => start(PLANNER_TOUR_STEPS), 800);
  };

  if (userType === "CLIENT" || userType === "VENDOR") {
    return (
      <div className="space-y-8 text-center">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground m-0 mb-3">
            Redirecting to your portal
          </h1>
          <p className="text-foreground-muted text-sm leading-relaxed max-w-sm mx-auto m-0">
            {userType === "CLIENT"
              ? "Taking you to the client portal."
              : "Taking you to the vendor portal."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <QuickStartPrompts
        onSelect={(seed) => setInitialPrompt(seed)}
      />

      <CreateEventChooserView
        description="Paste or upload a brief and we'll turn it into a live plan — or start from scratch."
        heading="Let's plan your first event."
        initialMode={initialPrompt ? "brief" : "choose"}
        initialPrompt={initialPrompt}
        key={initialPrompt ?? "choose"}
        onCreated={handleCreated}
        showBreadcrumb={false}
      />

      <MainButton
        className="mx-auto block text-xs text-foreground-muted underline underline-offset-2 hover:text-foreground"
        isDisabled={completeOnboarding.isPending}
        onClick={handleSkip}
        type="button"
        variant="link"
        size="link"
      >
        Skip for now
      </MainButton>
    </div>
  );
}
