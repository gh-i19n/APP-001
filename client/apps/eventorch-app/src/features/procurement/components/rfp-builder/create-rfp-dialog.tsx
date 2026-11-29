"use client";

import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import type { ProcurementRfp } from "@eventorch/api/contracts/procurement";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useEffect, useState } from "react";

interface CreateRfpDialogProps {
  readonly open: boolean;
  readonly serviceName: string;
  readonly serviceBrief: string;
  readonly minimumResponseDate: string | null;
  readonly maximumResponseDate: string | null;
  /** An existing draft turns this same form into the edit experience. */
  readonly rfp?: ProcurementRfp | null;
  readonly isPending: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSubmit: (input: {
    readonly title: string;
    readonly scope: string;
    readonly evaluationCriteria: string;
    readonly responseDeadline?: string;
  }) => void;
}

/** Guides the planner through the minimum information needed before shortlisting vendors. */
export function CreateRfpDialog({
  open,
  serviceName,
  serviceBrief,
  minimumResponseDate,
  maximumResponseDate,
  rfp,
  isPending,
  onOpenChange,
  onSubmit,
}: CreateRfpDialogProps) {
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState("");
  const [criteria, setCriteria] = useState("");
  const [deadline, setDeadline] = useState("");
  const deadlineOutsideReadinessWindow = Boolean(
    deadline &&
    (!minimumResponseDate ||
      !maximumResponseDate ||
      deadline < minimumResponseDate ||
      deadline > maximumResponseDate),
  );

  /** Prefills a new RFP from its service need, or restores a saved draft. */
  useEffect(() => {
    if (!open) return;
    setTitle(rfp?.title ?? `RFP: ${serviceName}`);
    setScope(rfp?.scope ?? serviceBrief);
    setCriteria(
      rfp?.evaluationCriteria ??
        "Relevant experience, understanding of the brief, delivery approach, team capacity, commercial value, and risk controls.",
    );
    setDeadline(rfp?.responseDeadline ?? "");
  }, [open, rfp, serviceBrief, serviceName]);

  return (
    <AppDialog
      className="sm:max-w-2xl"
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
            isDisabled={
              isPending ||
              !title.trim() ||
              !scope.trim() ||
              !criteria.trim() ||
              deadlineOutsideReadinessWindow
            }
            isLoading={isPending}
            onClick={() =>
              onSubmit({
                title,
                scope,
                evaluationCriteria: criteria,
                responseDeadline: deadline || undefined,
              })
            }
          >
            {isPending
              ? rfp
                ? "Saving…"
                : "Preparing…"
              : rfp
                ? "Save RFP draft"
                : "Prepare RFP"}
          </ActionButton>
        </div>
      }
      open={open}
      title={rfp ? "Edit RFP draft" : "Prepare the request for proposal"}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <FormControl>
          <FormControlLabel htmlFor="rfp-title">RFP title</FormControlLabel>
          <TextInput
            id="rfp-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="rfp-scope">
            What should vendors include in their response?
          </FormControlLabel>
          <TextAreaInput
            id="rfp-scope"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="rfp-criteria">
            How will proposals be evaluated?
          </FormControlLabel>
          <TextAreaInput
            id="rfp-criteria"
            value={criteria}
            onChange={(event) => setCriteria(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel>Proposal deadline</FormControlLabel>
          <DatePicker
            disabled={!minimumResponseDate || !maximumResponseDate}
            maxDate={maximumResponseDate ?? undefined}
            minDate={minimumResponseDate ?? undefined}
            placeholder="Select proposal deadline"
            value={deadline}
            onChange={setDeadline}
          />
          {!minimumResponseDate || !maximumResponseDate ? (
            <InlineNotice
              title="Set the service readiness window first"
              tone="warning"
            >
              To add a response deadline, first set this service&apos;s ready-by
              date inside the package window. A deadline is optional.
            </InlineNotice>
          ) : deadlineOutsideReadinessWindow ? (
            <InlineNotice
              title="Deadline is outside the readiness window"
              tone="warning"
            >
              {`Choose a response deadline from ${formatEventWindowDate(minimumResponseDate)} through ${formatEventWindowDate(maximumResponseDate)}.`}
            </InlineNotice>
          ) : (
            <p className="m-0 text-xs text-foreground-muted">
              Set a deadline for suppliers to respond before this service must
              be ready.
            </p>
          )}
        </FormControl>
      </div>
    </AppDialog>
  );
}
