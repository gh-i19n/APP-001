"use client";

import { useRouter } from "next/navigation";
import {
  Alert,
  AlertDismiss,
  AlertTitle,
  AlertDescription,
} from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button";

interface InviteTeamNudgeProps {
  readonly eventId: string;
  readonly onDismiss: () => void;
}

/**
 * Contextual, dismissible prompt shown once, right after a planner's first
 * event is created during onboarding — inviting is concrete ("to this event")
 * rather than an abstract upfront step.
 */
export function InviteTeamNudge({ eventId, onDismiss }: InviteTeamNudgeProps) {
  const router = useRouter();

  return (
    <>
      <Alert data-tour="invite-team-nudge" variant="info">
        <AlertDismiss onDismiss={onDismiss} />
        <AlertTitle>Invite your team</AlertTitle>
        <AlertDescription>
          <p>
            Add people to your organization, then assign them to this event from
            the People page.
          </p>
          <MainButton
            className="mt-1"
            onClick={() => router.push(`/settings/collaborators?returnTo=${encodeURIComponent(`/events/${eventId}/people?tab=team`)}`)}
            size="sm"
            type="button"
            variant="primary"
          >
            Manage organization members
          </MainButton>
        </AlertDescription>
      </Alert>
    </>
  );
}
