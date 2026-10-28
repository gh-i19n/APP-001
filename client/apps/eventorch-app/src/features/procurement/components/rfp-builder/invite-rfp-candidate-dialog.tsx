"use client";

import type {
  ProcurementRfp,
  RfpCandidate,
} from "@eventorch/api/contracts/procurement";
import { ActionJourneyDialog } from "@eventorch/ui/components/action-journey-dialog";
import { EntryField } from "@eventorch/ui/components/entry-field";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { RecordFacts } from "@eventorch/ui/components/record-facts";
import { useEffect, useState } from "react";

interface InviteRfpCandidateDialogProps {
  readonly open: boolean;
  readonly candidate: RfpCandidate | null;
  readonly rfp: ProcurementRfp | null;
  readonly isPending: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (recipientEmail: string) => Promise<void>;
}
/** Explicitly reviews one recipient and acknowledges only a confirmed invitation send. */
export function InviteRfpCandidateDialog({
  open,
  candidate,
  rfp,
  isPending,
  onOpenChange,
  onSubmit,
}: InviteRfpCandidateDialogProps) {
  const [email, setEmail] = useState("");
  useEffect(() => {
    if (open) setEmail(candidate?.contactEmail ?? "");
  }, [candidate?.id, candidate?.contactEmail, open]);
  if (!open || !candidate) return null;
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <ActionJourneyDialog
      canConfirm={validEmail && !isPending}
      confirmLabel="Send quote request"
      description="Review this supplier’s recipient and the issued request before sending. Other suppliers are invited separately."
      onClose={() => onOpenChange(false)}
      onConfirm={() => onSubmit(email.trim())}
      successDescription={`The quote request was sent to ${email.trim()}. The supplier can open the private link to quote or decline. Their response will appear on this service.`}
      successTitle="Supplier invitation sent"
      title={`Invite ${candidate.providerName} to quote`}
    >
      <RecordFacts
        columns={1}
        facts={[
          { label: "Request", value: rfp?.title },
          { label: "Issued scope", value: rfp?.scope },
          {
            label: "Response deadline",
            value: rfp?.responseDeadline ?? "No deadline set",
          },
        ]}
      />
      <EntryField
        description="You can correct the saved business contact for this invitation."
        kind="email"
        label="Supplier email"
        onChange={setEmail}
        required
        value={email}
      />
      <InlineNotice title="A private quote link will be emailed" tone="info">
        The supplier can respond without creating an account. A saved invitation
        and successful email delivery are separate outcomes; delivery errors can
        be retried here.
      </InlineNotice>
    </ActionJourneyDialog>
  );
}
