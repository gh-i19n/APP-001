"use client";

import { useReviseDeliveryPackageAllocationMutation } from "@/features/delivery-packages/hooks/use-planning";
import { BUDGET_TREATMENT_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  PackageAllocation,
  PackageBudgetTreatment,
} from "@eventorch/api/contracts/coordination-commercial";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useEffect, useState } from "react";

interface EditPackageBudgetDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly allocation: PackageAllocation | null;
  readonly budgetTreatment: PackageBudgetTreatment;
  readonly onOpenChange: (open: boolean) => void;
}

/** Lets a planner revise budget intention while preserving linked financial facts. */
export function EditPackageBudgetDialog({
  eventId,
  packageId,
  allocation,
  budgetTreatment,
  onOpenChange,
}: EditPackageBudgetDialogProps) {
  const revise = useReviseDeliveryPackageAllocationMutation(eventId);
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");

  /** Loads the selected purpose each time the planner opens the editor. */
  useEffect(() => {
    if (!allocation) return;
    setAmount(String(allocation.amount));
    setNotes(allocation.notes ?? "");
    setReason("");
  }, [allocation]);

  /** Saves a reasoned allocation revision and leaves ledger records untouched. */
  function submit() {
    if (!allocation) return;
    revise.mutate(
      {
        packageId,
        allocationId: allocation.id,
        label: "Package budget",
        amount: Number(amount),
        fundingTreatment: budgetTreatment,
        notes: notes || undefined,
        reason,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success("Package budget revised");
        },
        onError: (requestError) =>
          feedback.error(requestError, "Unable to revise the package budget."),
      },
    );
  }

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
            isDisabled={
              revise.isPending ||
              !amount ||
              Number.isNaN(Number(amount)) ||
              Number(amount) < 0 ||
              !reason.trim()
            }
            isLoading={revise.isPending}
            onClick={submit}
          >
            {revise.isPending ? "Saving…" : "Save budget revision"}
          </ActionButton>
        </div>
      }
      open={allocation !== null}
      title="Edit package budget"
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <FormControl>
          <FormControlLabel htmlFor="edit-budget-amount">
            Planned amount
          </FormControlLabel>
          <TextInput
            id="edit-budget-amount"
            min="0"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </FormControl>
        <p className="text-xs text-foreground-muted">
          Funding: {BUDGET_TREATMENT_LABELS[budgetTreatment]}. Update this in
          package setup.
        </p>
        <FormControl>
          <FormControlLabel htmlFor="edit-budget-notes">
            Planning notes
          </FormControlLabel>
          <TextAreaInput
            id="edit-budget-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControlLabel htmlFor="edit-budget-reason">
            Why is this changing?
          </FormControlLabel>
          <TextAreaInput
            id="edit-budget-reason"
            placeholder="For example: supplier research gave us a firmer working allowance."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </FormControl>
      </div>
    </AppDialog>
  );
}
