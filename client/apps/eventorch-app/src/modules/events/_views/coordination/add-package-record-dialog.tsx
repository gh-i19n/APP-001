"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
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
  CommercialLedgerEntryType,
  PackageAllocation,
  PackageBudgetTreatment,
  ServiceEngagement,
} from "../../types/coordination-commercial";

export type PackageRecordKind =
  | "allocation"
  | "ledger"
  | "engagement"
  | "deliverable"
  | "task";

interface AddPackageRecordDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly kind: PackageRecordKind | null;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly allocations: readonly PackageAllocation[];
  readonly engagements: readonly ServiceEngagement[];
  readonly onOpenChange: (open: boolean) => void;
}

const TITLES: Record<PackageRecordKind, string> = {
  allocation: "Allocate package funding",
  ledger: "Record commercial fact",
  engagement: "Add provider engagement",
  deliverable: "Define package deliverable",
  task: "Create package task",
};

/**
 * Reuses one token-backed form shell for the four child records a planner adds
 * inside a package, while each command still reaches its own backend use case.
 */
export function AddPackageRecordDialog({
  eventId,
  packageId,
  kind,
  teamMembers,
  allocations,
  engagements,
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
  const [ledgerType, setLedgerType] =
    useState<CommercialLedgerEntryType>("PACKAGE_ESTIMATE");
  const [allocationId, setAllocationId] = useState<string | undefined>();
  const [engagementId, setEngagementId] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const pending =
    allocate.isPending ||
    appendLedger.isPending ||
    engage.isPending ||
    deliver.isPending ||
    createTask.isPending;

  /** Clears the shared draft after any successful child-record command. */
  function complete() {
    setName("");
    setDescription("");
    setCriteria("");
    setAmount("");
    setDate("");
    setOwnerId(undefined);
    setAllocationId(undefined);
    setEngagementId(undefined);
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
          serviceEngagementId: engagementId,
          entryType: ledgerType,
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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              pending ||
              !name.trim() ||
              (kind === "engagement" && !description.trim()) ||
              (kind === "deliverable" && !criteria.trim()) ||
              ((kind === "allocation" || kind === "ledger") &&
                (!amount || Number.isNaN(Number(amount)))) ||
              (kind === "ledger" &&
                ledgerType === "COMMITMENT" &&
                !engagementId)
            }
            onClick={submit}
          >
            {pending ? "Saving…" : "Add to package"}
          </Button>
        </div>
      }
      open={kind !== null}
      title={kind ? TITLES[kind] : "Add package record"}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="package-record-name">
            {kind === "task"
              ? "Task"
              : kind === "allocation"
                ? "Allocation label"
                : kind === "ledger"
                  ? "Reference"
                  : "Name"}
          </Label>
          <Input
            id="package-record-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        {kind === "allocation" ? (
          <>
            <div className="space-y-2">
              <Label>Funding treatment</Label>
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
                  <SelectItem value="CONTROLLED_BUDGET">
                    Controlled budget
                  </SelectItem>
                  <SelectItem value="CLIENT_DIRECT">Client direct</SelectItem>
                  <SelectItem value="SPONSORED">Sponsored</SelectItem>
                  <SelectItem value="IN_KIND">In kind</SelectItem>
                  <SelectItem value="INTERNAL_RESOURCE">
                    Internal resource
                  </SelectItem>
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
              <Label>Commercial fact</Label>
              <Select
                value={ledgerType}
                onValueChange={(value) =>
                  setLedgerType(value as CommercialLedgerEntryType)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PACKAGE_ESTIMATE">
                    Package estimate
                  </SelectItem>
                  <SelectItem value="SUPPLIER_QUOTE">Supplier quote</SelectItem>
                  <SelectItem value="COMMITMENT">Commitment</SelectItem>
                  <SelectItem value="INVOICE">Invoice</SelectItem>
                  <SelectItem value="PAYMENT">Payment</SelectItem>
                  <SelectItem value="CREDIT">Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Package allocation</Label>
              <Select value={allocationId} onValueChange={setAllocationId}>
                <SelectTrigger>
                  <SelectValue placeholder="Optional allocation" />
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
              <Label>Provider engagement</Label>
              <Select value={engagementId} onValueChange={setEngagementId}>
                <SelectTrigger>
                  <SelectValue placeholder="Required for commitments" />
                </SelectTrigger>
                <SelectContent>
                  {engagements.map((engagement) => (
                    <SelectItem key={engagement.id} value={engagement.id}>
                      {engagement.name}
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

        <div className="space-y-2">
          <Label htmlFor="package-record-description">
            {kind === "engagement"
              ? "Provider brief"
              : kind === "allocation"
                ? "Notes"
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
            <Input
              id="package-record-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>
    </AppDialog>
  );
}
