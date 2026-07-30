"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { AuthShell } from "@/modules/auth/components/auth-shell";
import { bffClient } from "@/lib/http/bff-client";
import { tokenManager } from "@/lib/http/token-manager";
import { useSession } from "@/lib/session";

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
      setError("This event link is incomplete. Ask the event lead to add you again.");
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
    <AuthShell>
      <Card className="border border-rule-2 bg-eo-card">
        <CardContent className="space-y-4 p-6">
          {error ? (
            <>
              <Alert variant="destructive">
                <AlertTitle>Unable to open this event</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
              <Button
                className="w-full"
                onClick={() =>
                  router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`)
                }
                type="button"
              >
                Sign in with the invited account
              </Button>
            </>
          ) : (
            <div className="flex items-center justify-center gap-3 py-8 text-sm text-ink-4">
              <span className="size-5 animate-spin rounded-full border-2 border-rule border-t-accent" />
              Opening your event workspace...
            </div>
          )}
        </CardContent>
      </Card>
    </AuthShell>
  );
}
