"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { CreateEventChooserView } from "@/modules/events";
import { useCompleteOnboardingMutation } from "../../services/onboarding.service";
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
    else if (userType === "SUPPLIER" || userType === "VENDOR")
      window.location.replace(VENDOR_URL);
    else if (completed) router.replace("/events");
  }, [userType, completed, router]);

  const finish = async (eventSlug?: string) => {
    if (completeOnboarding.isPending) return;
    setError(null);
    try {
      await completeOnboarding.mutateAsync({ userType: "PLANNER" });
      await refresh();
      router.replace(
        eventSlug ? `/events/${eventSlug}/overview?onboarding=1` : "/events",
      );
    } catch {
      setError(
        "We could not confirm your setup. Your event is safe; try continuing again.",
      );
    }
  };

  const handleCreated = async (eventSlug: string) => {
    setCreatedSlug(eventSlug);
    await finish(eventSlug);
  };

  if (
    userType === "CLIENT" ||
    userType === "SUPPLIER" ||
    userType === "VENDOR" ||
    completed
  ) {
    return (
      <Card className="gap-0 p-0">
        <CardContent className="flex flex-col gap-4 p-5 sm:p-6">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <p
            className="m-0 flex items-center gap-2 text-sm text-foreground-muted"
            role="status"
          >
            <Icon name="Loader2" size={18} className="animate-spin" />
            Opening your workspace…
          </p>
        </CardContent>
      </Card>
    );
  }

  const busy = completeOnboarding.isPending;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 border-b border-border pb-6">
        <h1 className="m-0 text-3xl font-semibold tracking-tight">
          Your workspace is ready
        </h1>
        <p className="m-0 max-w-2xl text-sm leading-6 text-foreground-muted">
          Start with an event brief, begin from scratch, or go to your empty
          workspace. You can create an event later.
        </p>
        <ol className="m-0 grid list-none gap-2 p-0 sm:grid-cols-3">
          <li className="flex items-center gap-2 rounded-lg border border-border bg-surface-subtle px-3 py-2 text-sm text-foreground">
            <Icon
              name="CheckCircle2"
              size={16}
              className="shrink-0 text-success"
            />
            Account ready
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground">
            <Icon
              name="FileText"
              size={16}
              className="shrink-0 text-foreground-muted"
            />
            Describe your first event
          </li>
          <li className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground-muted">
            <Icon name="ArrowRight" size={16} className="shrink-0" />
            Open your workspace
          </li>
        </ol>
      </header>

      {error ? (
        <Alert variant="destructive" role="alert">
          <Icon name="AlertTriangle" size={16} />
          <AlertTitle>Could not finish setup</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {createdSlug ? (
        <Card className="gap-0 p-0">
          <CardHeader className="p-5 pb-0 sm:p-6 sm:pb-0">
            <CardTitle className="flex items-center gap-2">
              <Icon name="CheckCircle2" size={19} />
              Event created
            </CardTitle>
            <CardDescription>
              Your event is saved. Continue to open it.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 sm:p-6">
            <MainButton
              type="button"
              onClick={() => finish(createdSlug)}
              isDisabled={busy}
              ariaLabel={busy ? "Saving setup" : "Open event"}
            >
              {busy ? (
                <Icon name="Loader2" size={17} className="animate-spin" />
              ) : (
                <Icon name="ArrowRight" size={17} />
              )}
              {busy ? "Saving setup…" : "Open event"}
            </MainButton>
          </CardContent>
        </Card>
      ) : (
        <>
          <QuickStartPrompts onSelect={setInitialPrompt} />
          <CreateEventChooserView
            description="Paste or upload a brief to prepare a reviewable Brief Understanding, or enter the event details yourself."
            heading="Plan your first event"
            initialMode="brief"
            initialPrompt={initialPrompt}
            key={initialPrompt ?? "choose"}
            onCreated={handleCreated}
            showBreadcrumb={false}
            centerInViewport={false}
          />
          <MainButton
            className="self-start"
            type="button"
            variant="outline"
            isDisabled={busy}
            ariaLabel={busy ? "Opening workspace" : "Go to workspace for now"}
            onClick={() => finish()}
          >
            {busy ? (
              <Icon name="Loader2" size={17} className="animate-spin" />
            ) : (
              <Icon name="ArrowRight" size={17} />
            )}
            {busy ? "Opening workspace…" : "Go to workspace for now"}
          </MainButton>
        </>
      )}
    </div>
  );
}
