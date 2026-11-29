"use client";

import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useEffect, useState } from "react";

/**
 * The two acceptance decisions that send a deliverable somewhere with an
 * explanation: requesting changes (back to the provider) or waiving it (no
 * longer required). Both require a reason the backend records on the trail.
 */
export type DeliverableReasonKind = "request-changes" | "waive";

interface DeliverableReasonDialogProps {
  /** Which decision the dialog captures; null closes it. */
  readonly kind: DeliverableReasonKind | null;
  /** The deliverable's name, so the dialog can name exactly what is affected. */
  readonly deliverableName: string | null;
  /** True while the underlying mutation is in flight. */
  readonly pending: boolean;
  /** Fires the decision with the captured reason. */
  readonly onConfirm: (reason: string) => void;
  readonly onOpenChange: (open: boolean) => void;
}

// Copy per decision, kept in one place so the two flows read consistently.
const COPY: Record<
  DeliverableReasonKind,
  {
    readonly title: string;
    readonly label: string;
    readonly confirm: string;
    readonly confirmVariant: "primary" | "destructive";
  }
> = {
  "request-changes": {
    title: "Request changes",
    label: "What needs to change?",
    confirm: "Request changes",
    confirmVariant: "primary",
  },
  waive: {
    title: "Waive deliverable",
    label: "Why is this no longer required?",
    confirm: "Waive deliverable",
    confirmVariant: "destructive",
  },
};

/**
 * A small reason-capturing modal shared by the request-changes and waive
 * deliverable decisions. It stays a pure input surface: it owns only the draft
 * reason and raises the decision through `onConfirm`, so any caller can wire it
 * to its own mutation and page state. Naming the specific deliverable keeps the
 * decision unambiguous, per the guided-lifecycle "name exactly who/what is
 * affected" rule.
 */
export function DeliverableReasonDialog({
  kind,
  deliverableName,
  pending,
  onConfirm,
  onOpenChange,
}: DeliverableReasonDialogProps) {
  const [reason, setReason] = useState("");

  // Clears the draft whenever the dialog switches decision or reopens, so a
  // reason typed for one deliverable never leaks into the next.
  useEffect(() => {
    setReason("");
  }, [kind, deliverableName]);

  const copy = kind ? COPY[kind] : null;

  return (
    <AppDialog
      className="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </ActionButton>
          <ActionButton
            type="button"
            variant={copy?.confirmVariant ?? "primary"}
            isDisabled={pending || !reason.trim()}
            isLoading={pending}
            onClick={() => onConfirm(reason.trim())}
          >
            {pending ? "Saving…" : (copy?.confirm ?? "Confirm")}
          </ActionButton>
        </div>
      }
      open={kind !== null}
      title={copy?.title ?? "Deliverable decision"}
      onOpenChange={onOpenChange}
    >
      <FormControl>
        {deliverableName ? (
          <p className="text-sm text-foreground-muted">
            This applies to{" "}
            <span className="font-medium text-foreground">
              {deliverableName}
            </span>
            .
          </p>
        ) : null}
        <FormControlLabel htmlFor="deliverable-reason">
          {copy?.label ?? "Reason"}
        </FormControlLabel>
        <TextAreaInput
          id="deliverable-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormControl>
    </AppDialog>
  );
}
