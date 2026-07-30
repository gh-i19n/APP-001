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
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useAllocateDeliveryPackageMutation,
  useAppendPackageLedgerEntryMutation,
  useCreatePackageDeliverableMutation,
  useCreatePackageEngagementMutation,
  useCreatePackageTaskMutation,
} from "../../hooks/use-corporate-plan";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  PackageAllocation,
  PackageBudgetTreatment,
} from "../../types/coordination-commercial";
import { BUDGET_TREATMENT_LABELS } from "./planner-language";

export type PackageRecordKind =
  | "allocation"
  | "ledger"
  | "engagement"
  | "deliverable"
  | "task";

interface AddPackageRecordDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly packageName: string;
  readonly packageScope: string;
  readonly kind: PackageRecordKind | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly allocations: readonly PackageAllocation[];
  readonly onOpenChange: (open: boolean) => void;
}

const TITLES: Record<PackageRecordKind, string> = {
  allocation: "Set aside package budget",
  ledger: "Update package cost estimate",
  engagement: "Add a required provider service",
  deliverable: "Add an expected deliverable",
  task: "Add a task",
};

/**
 * Reuses one token-backed form shell for the four child records a planner adds
 * inside a package, while each command still reaches its own backend use case.
 */
export function AddPackageRecordDialog({
  eventId,
  packageId,
  packageName,
  packageScope,
  kind,
  teamMembers,
  allocations,
  onOpenChange,
}: AddPackageRecordDialogProps) {
  const allocate = useAllocateDeliveryPackageMutation(eventId);
  const appendLedger = useAppendPackageLedgerEntryMutation(eventId);
  const engage = useCreatePackageEngagementMutation(eventId);
  const deliver = useCreatePackageDeliverableMutation(eventId);
  const createTask = useCreatePackageTaskMutation(eventId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [criteria, setCriteria] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [fundingTreatment, setFundingTreatment] =
    useState<PackageBudgetTreatment>("CONTROLLED_BUDGET");
  const [allocationId, setAllocationId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const pending =
    allocate.isPending ||
    appendLedger.isPending ||
    engage.isPending ||
    deliver.isPending ||
    createTask.isPending;
  const allocationNeedsExplanation =
    kind === "allocation" &&
    name.trim().length > 0 &&
    !name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 3)
      .some((word) =>
        `${packageName} ${packageScope}`.toLowerCase().includes(word),
      );

  /** Clears the shared draft after any successful child-record command. */
  function complete() {
    setName("");
    setDescription("");
    setCriteria("");
    setAmount("");
    setDate("");
    setOwnerId(undefined);
    setAllocationId(undefined);
    setError(null);
    onOpenChange(false);
  }

  /** Routes the form to the bounded use case represented by its record kind. */
  function submit() {
    if (!kind) return;
    setError(null);
    const onError = (requestError: unknown) =>
      setError(
        getApiErrorMessage(requestError, `Unable to add the package ${kind}.`),
      );
    if (kind === "allocation") {
      allocate.mutate(
        {
          packageId,
          label: name,
          fundingTreatment,
          amount: Number(amount),
          notes: description || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "ledger") {
      appendLedger.mutate(
        {
          packageId,
          packageAllocationId: allocationId,
          entryType: "PACKAGE_ESTIMATE",
          status: "APPROVED",
          amount: Number(amount),
          reference: name || undefined,
          description: description || undefined,
          effectiveDate: date || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "engagement") {
      engage.mutate(
        {
          packageId,
          name,
          brief: description,
          estimatedAmount: Number(amount),
          targetDeliveryDate: date || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    if (kind === "deliverable") {
      deliver.mutate(
        {
          packageId,
          name,
          description: description || undefined,
          acceptanceCriteria: criteria,
          dueDate: date || undefined,
        },
        { onSuccess: complete, onError },
      );
      return;
    }
    createTask.mutate(
      {
        packageId,
        title: name,
        description: description || undefined,
        assignedTo: ownerId,
        dueDate: date || undefined,
      },
      { onSuccess: complete, onError },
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
              pending ||
              !name.trim() ||
              (kind === "engagement" && !description.trim()) ||
              (kind === "deliverable" && !criteria.trim()) ||
              ((kind === "allocation" || kind === "ledger") &&
                (!amount || Number.isNaN(Number(amount)))) ||
              (kind === "engagement" &&
                (!amount || Number.isNaN(Number(amount)))) ||
              (kind === "ledger" && !allocationId) ||
              (allocationNeedsExplanation && !description.trim())
            }
            isLoading={pending}
            onClick={submit}
          >
            {pending ? "Saving…" : "Add to package"}
          </MainButton>
        </div>
      }
      open={kind !== null}
      title={kind ? TITLES[kind] : "Add to package"}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="package-record-name">
            {kind === "task"
              ? "Task"
              : kind === "allocation"
                ? "Budget purpose"
                : kind === "ledger"
                  ? "Estimate name"
                  : "Name"}
          </Label>
          <Input
            id="package-record-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          {allocationNeedsExplanation ? (
            <p className="text-xs leading-relaxed text-warning">
              This purpose does not appear in the package direction. Explain
              why it belongs here, or add it to a more suitable package.
            </p>
          ) : null}
        </div>

        {kind === "allocation" ? (
          <>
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
                    .map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="package-record-amount">Amount</Label>
              <Input
                id="package-record-amount"
                min="0"
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
          </>
        ) : null}

        {kind === "ledger" ? (
          <>
            <div className="space-y-2">
              <Label>Which budget purpose does this estimate belong to?</Label>
              <Select value={allocationId} onValueChange={setAllocationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a package budget purpose" />
                </SelectTrigger>
                <SelectContent>
                  {allocations.map((allocation) => (
                    <SelectItem key={allocation.id} value={allocation.id}>
                      {allocation.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="package-record-ledger-amount">Amount</Label>
              <Input
                id="package-record-ledger-amount"
                min="0"
                type="number"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
          </>
        ) : null}

        {kind === "engagement" ? (
          <div className="space-y-2">
            <Label htmlFor="package-record-service-estimate">Service estimate</Label>
            <Input
              id="package-record-service-estimate"
              min="0"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
        ) : null}

        <div className="space-y-2">
          <Label htmlFor="package-record-description">
            {kind === "engagement"
              ? "What must the provider deliver?"
              : kind === "allocation"
                ? allocationNeedsExplanation
                  ? "Why does this belong in this package?"
                  : "Notes"
                : "Description"}
          </Label>
          <Textarea
            id="package-record-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        {kind === "deliverable" ? (
          <div className="space-y-2">
            <Label htmlFor="package-record-criteria">Acceptance criteria</Label>
            <Textarea
              id="package-record-criteria"
              value={criteria}
              onChange={(event) => setCriteria(event.target.value)}
            />
          </div>
        ) : null}

        {kind === "task" ? (
          <div className="space-y-2">
            <Label>Assignee</Label>
            <Select value={ownerId} onValueChange={setOwnerId}>
              <SelectTrigger>
                <SelectValue placeholder="Unassigned" />
              </SelectTrigger>
              <SelectContent>
                {teamMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {kind !== "allocation" ? (
          <div className="space-y-2">
            <Label htmlFor="package-record-date">
              {kind === "engagement"
                ? "Target delivery date"
                : kind === "ledger"
                  ? "Effective date"
                  : "Due date"}
            </Label>
            <DatePicker
              onChange={setDate}
              placeholder="Select date"
              value={date}
            />
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>
    </AppDialog>
  );
}
