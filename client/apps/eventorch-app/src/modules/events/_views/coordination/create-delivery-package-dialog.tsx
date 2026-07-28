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
import { useCreateDeliveryPackageMutation } from "../../hooks/use-corporate-plan";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryStrategy,
  PackageBudgetTreatment,
} from "../../types/coordination-commercial";

interface CreateDeliveryPackageDialogProps {
  readonly eventId: string;
  readonly open: boolean;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly onOpenChange: (open: boolean) => void;
}

/** Provides the minimum fields needed to create a real outcome boundary. */
export function CreateDeliveryPackageDialog({
  eventId,
  open,
  teamMembers,
  onOpenChange,
}: CreateDeliveryPackageDialogProps) {
  const createPackage = useCreateDeliveryPackageMutation(eventId);
  const [name, setName] = useState("");
  const [outcome, setOutcome] = useState("");
  const [scope, setScope] = useState("");
  const [strategy, setStrategy] = useState<DeliveryStrategy>("UNDECIDED");
  const [budgetTreatment, setBudgetTreatment] =
    useState<PackageBudgetTreatment>("TO_BE_ESTIMATED");
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const [targetEndDate, setTargetEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  /** Submits one package, then clears the local draft for the next outcome. */
  function submit() {
    setError(null);
    createPackage.mutate(
      {
        name,
        outcome,
        scope,
        deliveryStrategy: strategy,
        budgetTreatment,
        targetEndDate: targetEndDate || undefined,
        accountableTeamMemberId: ownerId,
        sourceType: "PLANNER_ADDED",
      },
      {
        onSuccess: () => {
          setName("");
          setOutcome("");
          setScope("");
          setStrategy("UNDECIDED");
          setBudgetTreatment("TO_BE_ESTIMATED");
          setOwnerId(undefined);
          setTargetEndDate("");
          onOpenChange(false);
        },
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              "Unable to create the delivery package.",
            ),
          ),
      },
    );
  }

  return (
    <AppDialog
      className="sm:max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={
              createPackage.isPending ||
              !name.trim() ||
              !outcome.trim() ||
              !scope.trim()
            }
            onClick={submit}
          >
            {createPackage.isPending ? "Creating…" : "Create package"}
          </Button>
        </div>
      }
      open={open}
      title="Create delivery package"
      onOpenChange={onOpenChange}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-name">Package name</Label>
          <Input
            id="package-name"
            placeholder="Main stage production"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-outcome">Outcome</Label>
          <Textarea
            id="package-outcome"
            placeholder="A safe, rehearsed, fully operational main stage for every plenary session."
            value={outcome}
            onChange={(event) => setOutcome(event.target.value)}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="package-scope">Scope</Label>
          <Textarea
            id="package-scope"
            placeholder="Stage, lighting, sound, screens, operator cover, rehearsals, setup, and dismantle."
            value={scope}
            onChange={(event) => setScope(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Delivery strategy</Label>
          <Select
            value={strategy}
            onValueChange={(value) => setStrategy(value as DeliveryStrategy)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="UNDECIDED">Undecided</SelectItem>
              <SelectItem value="INTERNAL">Internal</SelectItem>
              <SelectItem value="EXTERNAL">External provider</SelectItem>
              <SelectItem value="HYBRID">Hybrid</SelectItem>
              <SelectItem value="CLIENT_DIRECT">Client direct</SelectItem>
              <SelectItem value="SPONSORED">Sponsored</SelectItem>
              <SelectItem value="IN_KIND">In kind</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Budget treatment</Label>
          <Select
            value={budgetTreatment}
            onValueChange={(value) =>
              setBudgetTreatment(value as PackageBudgetTreatment)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TO_BE_ESTIMATED">To be estimated</SelectItem>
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
          <Label>Accountable owner</Label>
          <Select value={ownerId} onValueChange={setOwnerId}>
            <SelectTrigger>
              <SelectValue placeholder="Assign later" />
            </SelectTrigger>
            <SelectContent>
              {teamMembers.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                  {member.role ? ` · ${member.role}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="package-target-date">Target delivery date</Label>
          <Input
            id="package-target-date"
            type="date"
            value={targetEndDate}
            onChange={(event) => setTargetEndDate(event.target.value)}
          />
        </div>
      </div>
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
    </AppDialog>
  );
}
