"use client";

import { AuthShell } from "@/features/authentication/components/auth-shell";
import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { useSession } from "@/infrastructure/session/index";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import { ContentPanel, ContentPanelBody } from "@eventorch/ui/components/content-panel";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Landing screen for the "open event from email" link a teammate gets when
// they're added to an event. Confirms the signed-in account matches the
// invited recipient and organization, switches the active org if needed,
// then redirects straight into the event — surfacing a clear error (with a
// way to sign in as the right account) if any of those checks fail.
export function EventEmailEntry() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session, status, refresh } = useSession();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const event = searchParams.get("event");
  const organizationId = searchParams.get("organizationId");
  const recipientId = searchParams.get("recipientId");
  const returnTo = `/open-event?${searchParams.toString()}`;

  useEffect(() => {
    if (status === "loading" || started.current) return;
    if (!event || !organizationId || !recipientId) {
      setError(
        "This event link is incomplete. Ask the event lead to add you again.",
      );
      return;
    }
    if (status === "unauthenticated" || !session) {
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }

    const signedInUserId = session.user.employee.id;
    if (signedInUserId !== recipientId) {
      setError(
        `This event link was sent to a different Eventorch account. You are signed in as ${session.user.employee.email}.`,
      );
      return;
    }

    const hasMembership = session.user.memberships.some(
      (membership) => membership.organizationId === organizationId,
    );
    if (!hasMembership) {
      setError(
        "Your account does not have access to this organization. Ask the event lead to add you again.",
      );
      return;
    }

    started.current = true;
    const openEvent = async () => {
      try {
        if (session.user.organizationId !== organizationId) {
          await bffClient.post("auth/switch-org", { organizationId });
          tokenManager.invalidate();
          await refresh();
          queryClient.clear();
        }
        router.replace(`/events/${encodeURIComponent(event)}`);
      } catch {
        started.current = false;
        setError(
          "Eventorch could not switch to the event organization. Please sign in again with the invited account.",
        );
      }
    };
    void openEvent();
  }, [
    event,
    organizationId,
    queryClient,
    recipientId,
    refresh,
    returnTo,
    router,
    session,
    status,
  ]);

  return (
    <AuthShell
      title="Opening your event"
      description="Checking your account and organization access."
    >
      <ContentPanel className="border border-border bg-surface">
        <ContentPanelBody className="space-y-4 p-6">
          {error ? (
            <>
              <InlineNotice tone="danger" role="alert">
                <InlineNoticeTitle>Unable to open this event</InlineNoticeTitle>
                <InlineNoticeDescription>{error}</InlineNoticeDescription>
              </InlineNotice>
              <ActionButton
                className="w-full"
                onClick={() =>
                  router.replace(
                    `/login?returnTo=${encodeURIComponent(returnTo)}`,
                  )
                }
                type="button"
              >
                Sign in with the invited account
              </ActionButton>
            </>
          ) : (
            <div className="flex items-center justify-center gap-3 py-8 text-sm text-foreground-muted">
              <Icon name="Loader2" size={20} className="animate-spin" />
              Opening your event workspace...
            </div>
          )}
        </ContentPanelBody>
      </ContentPanel>
    </AuthShell>
  );
}
