"use client";

import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { useEffect, useRef, useState } from "react";
import { feedback } from "@/lib/tools/feedback";
import { useUpdatePackageEngagementMutation } from "../../hooks/use-corporate-plan";
import type {
  PackageScheduleWindow,
  ServiceEngagement,
} from "../../types/coordination-commercial";
import type { PackageMemberOption } from "./package-team-options";
import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "./planner-language";

interface EditProviderServiceDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly engagement: ServiceEngagement | null;
  readonly coordinators: readonly PackageMemberOption[];
  readonly onOpenChange: (open: boolean) => void;
}

/**
 * Lets a planner correct a provider service already sitting on a package.
 *
 * This is deliberately a separate dialog from the one that *adds* a service,
 * mirroring how `EditPackageBudgetDialog` sits alongside the add-record dialog:
 * adding drafts a brand-new record, while editing repairs an existing one that
 * already carries a lifecycle status and a procurement trail. Without this, a
 * simple typo would force a cancel-and-recreate, which throws away that trail
 * and leaves a misleading CANCELLED record behind.
 *
 * Only descriptive detail is editable here — lifecycle status and vendor
 * selection move through their own dedicated commands, so an edit can never
 * silently advance or reassign the engagement.
 */
export function EditProviderServiceDialog({
  eventId,
  packageId,
  engagement,
  coordinators,
  onOpenChange,
}: EditProviderServiceDialogProps) {
  const update = useUpdatePackageEngagementMutation(eventId);
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [completionCheck, setCompletionCheck] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [coordinatorId, setCoordinatorId] = useState("");
  const [scheduleWindow, setScheduleWindow] =
    useState<PackageScheduleWindow>("PRE_EVENT");
  const initializedEngagementId = useRef<string | null>(null);

  /** Reloads the selected service each time the planner opens the editor. */
  useEffect(() => {
    if (!engagement) {
      initializedEngagementId.current = null;
      return;
    }
    if (initializedEngagementId.current === engagement.id) return;
    initializedEngagementId.current = engagement.id;
    setName(engagement.name);
    setBrief(engagement.brief);
    setCompletionCheck(engagement.completionCheck ?? "");
    setAmount(
      engagement.estimatedAmount === null
        ? ""
        : String(engagement.estimatedAmount),
    );
    setDate(engagement.targetDeliveryDate ?? "");
    setCoordinatorId(engagement.coordinatorPackageMemberId ?? "");
    setScheduleWindow(engagement.scheduleWindow);
  }, [engagement]);

  /** Saves the corrected detail, leaving lifecycle and vendor state untouched. */
  function submit() {
    if (!engagement) return;
    update.mutate(
      {
        packageId,
        engagementId: engagement.id,
        name,
        brief,
        completionCheck: completionCheck.trim() || undefined,
        estimatedAmount: Number(amount),
        coordinatorPackageMemberId: coordinatorId,
        targetDeliveryDate: date || undefined,
        scheduleWindow,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success(`${name} updated`);
        },
        onError: (requestError) =>
          feedback.error(
            requestError,
            "Unable to update the provider service.",
          ),
      },
    );
  }

  return (
    <AppDialog
      className={cn("sm:max-w-lg")}
      footer={
        <div className={cn("flex justify-end gap-2")}>
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={
              update.isPending ||
              !name.trim() ||
              !brief.trim() ||
              !amount ||
              Number.isNaN(Number(amount)) ||
              Number(amount) < 0 ||
              !coordinatorId
            }
            isLoading={update.isPending}
            onClick={submit}
          >
            {update.isPending ? "Saving…" : "Save service details"}
          </MainButton>
        </div>
      }
      open={engagement !== null}
      title="Edit provider service"
      onOpenChange={onOpenChange}
    >
      <div className={cn("space-y-4")}>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-name">Name</FieldLabel>
          <Input
            id="edit-provider-service-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-estimate">
            Service estimate
          </FieldLabel>
          <Input
            id="edit-provider-service-estimate"
            min="0"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-brief">
            Provider service brief
          </FieldLabel>
          <Textarea
            id="edit-provider-service-brief"
            value={brief}
            onChange={(event) => setBrief(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-completion-check">
            Service-level completion check
            <span className={cn("text-foreground-muted")}> (optional)</span>
          </FieldLabel>
          <Textarea
            id="edit-provider-service-completion-check"
            value={completionCheck}
            onChange={(event) => setCompletionCheck(event.target.value)}
          />
          <p className={cn("text-xs text-foreground-muted")}>
            Use this when the service has no separate output to hand over.
          </p>
        </Field>
        <Field>
          <FieldLabel>Service coordinator</FieldLabel>
          <Select value={coordinatorId} onValueChange={setCoordinatorId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a service coordinator" />
            </SelectTrigger>
            <SelectContent>
              {coordinators.map((coordinator) => (
                <SelectItem
                  key={coordinator.packageMemberId}
                  value={coordinator.packageMemberId}
                >
                  {coordinator.name} — {coordinator.responsibility}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-date">
            Target delivery date
          </FieldLabel>
          <DatePicker
            onChange={setDate}
            placeholder="Select date"
            value={date}
          />
        </Field>
        <Field>
          <FieldLabel>Schedule placement</FieldLabel>
          <Select
            value={scheduleWindow}
            onValueChange={(value) =>
              setScheduleWindow(value as PackageScheduleWindow)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PACKAGE_SCHEDULE_WINDOW_LABELS).map(
                ([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </Field>
      </div>
    </AppDialog>
  );
}
