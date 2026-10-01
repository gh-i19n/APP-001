"use client";

import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Input } from "@eventorch/ui/components/input";
import { Textarea } from "@eventorch/ui/components/textarea";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { cn } from "@eventorch/ui/lib/utils";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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
import { useEventAuthorization } from "../../hooks/use-planner-event";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
  ServiceEngagement,
} from "../../types/coordination-commercial";
import type { PackageMemberOption } from "./package-team-options";
import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "./planner-language";
import {
  DeliverableDefinitionFields,
  deliverableDraftFrom,
  emptyDeliverableDraft,
  serviceDeliverableInput,
  validDeliverableDraft,
  type DeliverableDraft,
} from "./deliverable-definition-fields";

interface EditProviderServiceDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly engagement: ServiceEngagement | null;
  readonly deliverables: readonly PackageDeliverable[];
  readonly coordinators: readonly PackageMemberOption[];
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly currentPackageMemberId: string | null;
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
 * Service detail and editable linked deliverables share one save. Lifecycle
 * status and vendor selection still use their dedicated commands.
 */
export function EditProviderServiceDialog({
  eventId,
  packageId,
  engagement,
  deliverables,
  coordinators,
  ownerOptions,
  currentPackageMemberId,
  onOpenChange,
}: EditProviderServiceDialogProps) {
  const update = useUpdatePackageEngagementMutation(eventId);
  const authorization = useEventAuthorization(eventId);
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [deliverableDrafts, setDeliverableDrafts] = useState<
    DeliverableDraft[]
  >([]);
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
    setDeliverableDrafts(
      deliverables
        .filter(
          (item) =>
            item.serviceEngagementId === engagement.id &&
            item.status !== "SUBMITTED" &&
            item.status !== "ACCEPTED" &&
            item.status !== "WAIVED" &&
            item.ownerPackageMemberId !== currentPackageMemberId,
        )
        .map(deliverableDraftFrom),
    );
    setAmount(
      engagement.estimatedAmount === null
        ? ""
        : String(engagement.estimatedAmount),
    );
    setDate(engagement.targetDeliveryDate ?? "");
    setCoordinatorId(engagement.coordinatorPackageMemberId ?? "");
    setScheduleWindow(engagement.scheduleWindow);
  }, [currentPackageMemberId, deliverables, engagement]);

  const otherDeliverables = engagement
    ? deliverables.filter(
        (item) =>
          item.serviceEngagementId === engagement.id &&
          !deliverableDrafts.some((draft) => draft.id === item.id),
      )
    : [];

  function changeDeliverable(index: number, draft: DeliverableDraft) {
    setDeliverableDrafts((current) =>
      current.map((item, position) => (position === index ? draft : item)),
    );
  }

  /** Saves the corrected detail, leaving lifecycle and vendor state untouched. */
  function submit() {
    if (!engagement) return;
    const changedDeliverables = deliverableDrafts.filter((draft) => {
      if (!draft.id) return true;
      const original = deliverables.find((item) => item.id === draft.id);
      return (
        !original ||
        JSON.stringify(draft) !== JSON.stringify(deliverableDraftFrom(original))
      );
    });
    update.mutate(
      {
        packageId,
        engagementId: engagement.id,
        name,
        brief,
        completionCheck: engagement.completionCheck ?? undefined,
        estimatedAmount: Number(amount),
        coordinatorPackageMemberId: coordinatorId,
        targetDeliveryDate: date || undefined,
        scheduleWindow,
        deliverables: changedDeliverables.map(serviceDeliverableInput),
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
              !coordinatorId ||
              deliverableDrafts.some((draft) => !validDeliverableDraft(draft))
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
                  {coordinator.name}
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
        <section aria-label="Service deliverables" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Icon name="DocumentText" size={16} />
              Service deliverables
            </h3>
            <MainButton
              icon={<Icon name="Add" size={14} />}
              isLeftIconVisible
              onClick={() =>
                setDeliverableDrafts((current) => [
                  ...current,
                  emptyDeliverableDraft(),
                ])
              }
              size="sm"
              variant="outline"
            >
              Add deliverable
            </MainButton>
          </div>
          {deliverableDrafts.map((draft, index) => (
            <div
              className="space-y-3 rounded-lg bg-surface-subtle p-4"
              key={draft.id ?? `new-${index}`}
            >
              {!draft.id ? (
                <div className="flex justify-end">
                  <MainButton
                    onClick={() =>
                      setDeliverableDrafts((current) =>
                        current.filter((_, position) => position !== index),
                      )
                    }
                    size="sm"
                    variant="ghost"
                  >
                    Remove
                  </MainButton>
                </div>
              ) : null}
              <DeliverableDefinitionFields
                eventEnd={authorization.data?.endDate}
                eventStart={authorization.data?.startDate}
                idPrefix={`edit-service-output-${draft.id ?? index}`}
                onChange={(next) => changeDeliverable(index, next)}
                ownerOptions={ownerOptions}
                value={draft}
              />
            </div>
          ))}
          {otherDeliverables.map((item) => (
            <p className="m-0 text-sm text-foreground-muted" key={item.id}>
              {item.name} · {item.status.replaceAll("_", " ").toLowerCase()}
            </p>
          ))}
          {deliverableDrafts.length === 0 && otherDeliverables.length === 0 ? (
            <p className="m-0 text-sm text-foreground-muted">
              Add a service deliverable to define what the provider must hand
              over.
            </p>
          ) : null}
        </section>
      </div>
    </AppDialog>
  );
}
