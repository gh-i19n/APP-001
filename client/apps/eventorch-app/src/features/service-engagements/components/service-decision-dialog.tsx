"use client";

import { useState, type ReactNode } from "react";
import { ActionJourneyDialog } from "@eventorch/ui/components/action-journey-dialog";
import { RecordFacts } from "@eventorch/ui/components/record-facts";
import { EntryField } from "@eventorch/ui/components/entry-field";

export interface ServiceDecision {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly successTitle: string;
  readonly successDescription: string;
  readonly facts?: readonly {
    readonly label: string;
    readonly value: ReactNode;
  }[];
  readonly requiresReason?: boolean;
  readonly factsColumns?: 1 | 2;
  readonly continueLabel?: string;
  readonly onContinue?: () => void;
  readonly execute: (reason: string) => Promise<unknown>;
}
/** Owns review input independently from the request and the supplier's actual quote. */
export function ServiceDecisionDialog({
  decision,
  onClose,
}: {
  readonly decision: ServiceDecision;
  readonly onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <ActionJourneyDialog
      {...decision}
      canConfirm={!decision.requiresReason || Boolean(reason.trim())}
      onClose={onClose}
      onConfirm={async () => {
        await decision.execute(reason.trim());
      }}
    >
      {decision.facts ? (
        <RecordFacts
          columns={decision.factsColumns ?? 2}
          facts={decision.facts}
        />
      ) : null}
      {decision.requiresReason ? (
        <EntryField
          description="The service owners will receive this reason so they can revise and resubmit."
          kind="textarea"
          label="Requested revision"
          maxLength={4000}
          onChange={setReason}
          required
          value={reason}
        />
      ) : null}
    </ActionJourneyDialog>
  );
}
