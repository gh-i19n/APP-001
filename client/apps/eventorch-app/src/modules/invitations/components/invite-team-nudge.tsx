"use client";

import { useState } from "react";
import {
  Alert,
  AlertDismiss,
  AlertTitle,
  AlertDescription,
} from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button";
import { InviteTeamModal } from "./invite-team-modal";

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
  const [modalOpen, setModalOpen] = useState(false);

  function handleModalOpenChange(open: boolean) {
    setModalOpen(open);
    if (!open) onDismiss();
  }

  return (
    <>
      <Alert data-tour="invite-team-nudge">
        <AlertDismiss onDismiss={onDismiss} />
        <AlertTitle>Invite your team</AlertTitle>
        <AlertDescription>
          <p>
            Bring in the people who&apos;ll help plan this event — assign
            workstreams and share progress as you go.
          </p>
          <MainButton
            className="mt-1"
            onClick={() => setModalOpen(true)}
            size="sm"
            type="button"
            variant="primary"
          >
            Invite your team
          </MainButton>
        </AlertDescription>
      </Alert>
      <InviteTeamModal
        eventId={eventId}
        onOpenChange={handleModalOpenChange}
        open={modalOpen}
      />
    </>
  );
}
