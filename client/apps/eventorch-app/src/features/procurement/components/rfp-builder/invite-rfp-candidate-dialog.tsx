"use client";

import type {
  ProcurementRfp,
  RfpCandidate,
} from "@eventorch/api/contracts/procurement";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { Alert, AlertDescription } from "@eventorch/ui/primitives/alert";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import { useEffect, useState } from "react";

interface InviteRfpCandidateDialogProps {
  readonly open: boolean;
  readonly candidate: RfpCandidate | null;
  readonly rfp: ProcurementRfp | null;
  readonly isPending: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (recipientEmail: string) => void;
}

/** Reviews one supplier's quote request and confirms its email recipient. */
export function InviteRfpCandidateDialog({
  open,
  candidate,
  rfp,
  isPending,
  onOpenChange,
  onSubmit,
}: InviteRfpCandidateDialogProps) {
  const [email, setEmail] = useState("");
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  useEffect(() => {
    if (open) setEmail(candidate?.contactEmail ?? "");
  }, [candidate?.id, candidate?.contactEmail, open]);

  return (
    <AppDialog
      className="sm:max-w-xl"
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            isDisabled={isPending}
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={isPending || !validEmail}
            isLoading={isPending}
            onClick={() => onSubmit(email.trim())}
          >
            {isPending ? "Sending…" : "Send quote request"}
          </ActionButton>
        </div>
      }
      open={open}
      title={`Invite ${candidate?.providerName ?? "supplier"} to quote`}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="flex flex-col">
          <p className="m-0 text-sm font-medium text-foreground">
            {rfp?.title}
          </p>
          <p className="my-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
            {rfp?.scope}
          </p>
          {rfp?.responseDeadline ? (
            <p className="m-0 text-xs text-foreground-muted">
              Quote requested by{" "}
              {formatViewerCalendarDate(rfp.responseDeadline, {
                day: "numeric",
                month: "long",
                year: "numeric",
              }) ?? rfp.responseDeadline}
            </p>
          ) : null}
        </div>
        <Field>
          <FieldLabel htmlFor="rfp-invitation-email">Supplier email</FieldLabel>
          <Input
            autoComplete="email"
            id="rfp-invitation-email"
            placeholder="contact@supplier.com"
            required
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <p className="m-0 text-xs text-foreground-muted">
            The request will be sent to this address. You can correct the saved
            contact here.
          </p>
        </Field>
        <Alert variant="info">
          <Icon name="Info" size={16} />
          <AlertDescription>
            Eventorch emails a private link for this quote request. The supplier
            can review the scope and submit a quote from a phone without
            creating a vendor account.
          </AlertDescription>
        </Alert>
      </div>
    </AppDialog>
  );
}
