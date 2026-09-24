"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { CreateEventChooserView } from "@/modules/events";
import { useCompleteOnboardingMutation } from "../../services/onboarding.service";
import { QuickStartPrompts } from "../../_components/quick-start-prompts";
import { requiredPublicEnv } from "@/lib/env";

const PORTAL_URL = requiredPublicEnv("NEXT_PUBLIC_PORTAL_URL", process.env.NEXT_PUBLIC_PORTAL_URL);
const VENDOR_URL = requiredPublicEnv("NEXT_PUBLIC_VENDOR_URL", process.env.NEXT_PUBLIC_VENDOR_URL);

/** First use is optional; completing it is a persisted account state. */
export function OnboardingSetup() {
  const router = useRouter();
  const { data: session, refresh } = useSession();
  const completeOnboarding = useCompleteOnboardingMutation();
  const [initialPrompt, setInitialPrompt] = useState<string | undefined>();
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const userType = session?.user?.userType ?? null;
  const completed = session?.user?.onboardingCompleted ?? false;

  useEffect(() => {
    if (userType === "CLIENT") window.location.replace(PORTAL_URL);
    else if (userType === "SUPPLIER" || userType === "VENDOR") window.location.replace(VENDOR_URL);
    else if (completed) router.replace("/events");
  }, [userType, completed, router]);

  const finish = async (eventSlug?: string) => {
    if (completeOnboarding.isPending) return;
    setError(null);
    try {
      await completeOnboarding.mutateAsync({ userType: "PLANNER" });
      await refresh();
      router.replace(eventSlug ? `/events/${eventSlug}/overview?onboarding=1` : "/events");
    } catch {
      setError("We could not confirm your setup. Your event is safe; try continuing again.");
    }
  };

  const handleCreated = async (eventSlug: string) => {
    setCreatedSlug(eventSlug);
    await finish(eventSlug);
  };

  if (userType === "CLIENT" || userType === "SUPPLIER" || userType === "VENDOR" || completed) {
    return <div className="flex items-center gap-3 text-sm text-foreground-muted" role="status"><Icon name="Loader2" size={18} className="animate-spin" />Opening your workspace…</div>;
  }

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-3 border-b border-border pb-6">
        <p className="m-0 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-foreground-muted"><Icon name="Calendar" size={16} />Planner setup</p>
        <h1 className="m-0 text-3xl font-semibold tracking-tight">Your workspace is ready</h1>
        <p className="m-0 max-w-2xl text-sm leading-6 text-foreground-muted">Start with an event brief, begin from scratch, or go to your empty workspace. You can create an event later.</p>
      </header>

      {error ? <Alert variant="destructive" role="alert"><AlertTitle>Could not finish setup</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}

      {createdSlug ? (
        <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-6">
          <div className="flex items-center gap-2 font-semibold"><Icon name="CheckCircle2" size={19} />Event created</div>
          <p className="m-0 text-sm text-foreground-muted">Your event is saved. Continue to open it.</p>
          <Button type="button" onClick={() => finish(createdSlug)} disabled={completeOnboarding.isPending}>
            {completeOnboarding.isPending ? <Icon name="Loader2" size={17} className="animate-spin" /> : <Icon name="ArrowRight" size={17} />}
            {completeOnboarding.isPending ? "Saving setup…" : "Open event"}
          </Button>
        </div>
      ) : (
        <>
          <QuickStartPrompts onSelect={setInitialPrompt} />
          <CreateEventChooserView
            description="Paste or upload a brief and turn it into a plan, or start from scratch."
            heading="Plan your first event"
            initialMode="brief"
            initialPrompt={initialPrompt}
            key={initialPrompt ?? "choose"}
            onCreated={handleCreated}
            showBreadcrumb={false}
          />
          <Button className="self-start" type="button" variant="outline" disabled={completeOnboarding.isPending} onClick={() => finish()}>
            {completeOnboarding.isPending ? <Icon name="Loader2" size={17} className="animate-spin" /> : <Icon name="ArrowRight" size={17} />}
            {completeOnboarding.isPending ? "Opening workspace…" : "Go to workspace for now"}
          </Button>
        </>
      )}
    </div>
  );
}
