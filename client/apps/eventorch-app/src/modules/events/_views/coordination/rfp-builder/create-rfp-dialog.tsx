"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { useEffect, useState } from "react";
import type { ProcurementRfp } from "../../../types/procurement";

interface CreateRfpDialogProps {
  readonly open: boolean;
  readonly serviceName: string;
  readonly serviceBrief: string;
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
  rfp,
  isPending,
  onOpenChange,
  onSubmit,
}: CreateRfpDialogProps) {
  const [title, setTitle] = useState("");
  const [scope, setScope] = useState("");
  const [criteria, setCriteria] = useState("");
  const [deadline, setDeadline] = useState("");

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
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={
              isPending || !title.trim() || !scope.trim() || !criteria.trim()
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
          </MainButton>
        </div>
      }
      open={open}
      title={rfp ? "Edit RFP draft" : "Prepare the request for proposal"}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="rfp-title">RFP title</Label>
          <Input
            id="rfp-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rfp-scope">
            What should vendors include in their response?
          </Label>
          <Textarea
            id="rfp-scope"
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rfp-criteria">How will proposals be evaluated?</Label>
          <Textarea
            id="rfp-criteria"
            value={criteria}
            onChange={(event) => setCriteria(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Proposal deadline</Label>
          <DatePicker
            placeholder="Select proposal deadline"
            value={deadline}
            onChange={setDeadline}
          />
        </div>
      </div>
    </AppDialog>
  );
}
