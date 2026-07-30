"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useEffect, useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { useReviseDeliveryPackageAllocationMutation } from "../../hooks/use-corporate-plan";
import type {
  PackageAllocation,
  PackageBudgetTreatment,
} from "../../types/coordination-commercial";
import { BUDGET_TREATMENT_LABELS } from "./planner-language";

interface EditPackageBudgetDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly allocation: PackageAllocation | null;
  readonly onOpenChange: (open: boolean) => void;
}

/** Lets a planner revise budget intention while preserving linked financial facts. */
export function EditPackageBudgetDialog({
  eventId,
  packageId,
  allocation,
  onOpenChange,
}: EditPackageBudgetDialogProps) {
  const revise = useReviseDeliveryPackageAllocationMutation(eventId);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [fundingTreatment, setFundingTreatment] =
    useState<PackageBudgetTreatment>("CONTROLLED_BUDGET");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** Loads the selected purpose each time the planner opens the editor. */
  useEffect(() => {
    if (!allocation) return;
    setLabel(allocation.label);
    setAmount(String(allocation.amount));
    setFundingTreatment(allocation.fundingTreatment);
    setNotes(allocation.notes ?? "");
    setReason("");
    setError(null);
  }, [allocation]);

  /** Saves a reasoned allocation revision and leaves ledger records untouched. */
  function submit() {
    if (!allocation) return;
    setError(null);
    revise.mutate(
      {
        packageId,
        allocationId: allocation.id,
        label,
        amount: Number(amount),
        fundingTreatment,
        notes: notes || undefined,
        reason,
      },
      {
        onSuccess: () => onOpenChange(false),
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              "Unable to revise the package budget.",
            ),
          ),
      },
    );
  }

  return (
    <AppDialog
      className="sm:max-w-lg"
      footer={
        <div className="flex justify-end gap-2">
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={
              revise.isPending ||
              !label.trim() ||
              !amount ||
              Number.isNaN(Number(amount)) ||
              Number(amount) < 0 ||
              !reason.trim()
            }
            isLoading={revise.isPending}
            onClick={submit}
          >
            {revise.isPending ? "Saving…" : "Save budget revision"}
          </MainButton>
        </div>
      }
      open={allocation !== null}
      title="Edit package budget"
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="edit-budget-purpose">Budget purpose</Label>
          <Input
            id="edit-budget-purpose"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-budget-amount">Planned amount</Label>
          <Input
            id="edit-budget-amount"
            min="0"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>How will this be paid for?</Label>
          <Select
            value={fundingTreatment}
            onValueChange={(value) =>
              setFundingTreatment(value as PackageBudgetTreatment)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(BUDGET_TREATMENT_LABELS)
                .filter(([value]) => value !== "TO_BE_ESTIMATED")
                .map(([value, text]) => (
                  <SelectItem key={value} value={value}>
                    {text}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-budget-notes">Planning notes</Label>
          <Textarea
            id="edit-budget-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="edit-budget-reason">Why is this changing?</Label>
          <Textarea
            id="edit-budget-reason"
            placeholder="For example: supplier research gave us a firmer working allowance."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
      </div>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
    </AppDialog>
  );
}
