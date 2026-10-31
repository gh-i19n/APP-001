"use client";

import { CreateEventChooserView } from "@/features/event-catalog/components/create-event-chooser";
import { useCompleteOnboardingMutation } from "@/features/onboarding/services/onboarding.service";
import { useSession } from "@/infrastructure/session/index";
import { requiredPublicEnv } from "@eventorch/config/public-environment";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelDescription,
  ContentPanelHeader,
  ContentPanelTitle,
} from "@eventorch/ui/components/content-panel";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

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
      <ContentPanel className="gap-0 p-0">
        <ContentPanelBody className="flex flex-col gap-4 p-5 sm:p-6">
          <LoadingSkeleton className="h-6 w-2/3" />
          <LoadingSkeleton className="h-4 w-full" />
          <LoadingSkeleton className="h-4 w-5/6" />
          <p
            className="m-0 flex items-center gap-2 text-sm text-foreground-muted"
            role="status"
          >
            <Icon name="Loader2" size={18} className="animate-spin" />
            Opening your workspace…
          </p>
        </ContentPanelBody>
      </ContentPanel>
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
        <InlineNotice tone="danger" role="alert">
          <Icon name="AlertTriangle" size={16} />
          <InlineNoticeTitle>Could not finish setup</InlineNoticeTitle>
          <InlineNoticeDescription>{error}</InlineNoticeDescription>
        </InlineNotice>
      ) : null}

      {createdSlug ? (
        <ContentPanel className="gap-0 p-0">
          <ContentPanelHeader className="p-5 pb-0 sm:p-6 sm:pb-0">
            <ContentPanelTitle className="flex items-center gap-2">
              <Icon name="CheckCircle2" size={19} />
              Event created
            </ContentPanelTitle>
            <ContentPanelDescription>
              Your event is saved. Continue to open it.
            </ContentPanelDescription>
          </ContentPanelHeader>
          <ContentPanelBody className="p-5 sm:p-6">
            <ActionButton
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
            </ActionButton>
          </ContentPanelBody>
        </ContentPanel>
      ) : (
        <>
          <CreateEventChooserView
            description="Paste or upload a brief to prepare a reviewable Brief Understanding, or enter the event details yourself."
            heading="Plan your first event"
            initialMode="brief"
            onCreated={handleCreated}
            showBreadcrumb={false}
            centerInViewport={false}
          />
          <ActionButton
            className="self-center"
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
          </ActionButton>
          <ActionButton href="/brief-builder" variant="ghost" className="self-center" icon={<Icon name="LucideSparkles" size={16} />} isLeftIconVisible>Start by building an event brief</ActionButton>
        </>
      )}
    </div>
  );
}
