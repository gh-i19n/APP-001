"use client";

import {
  DeliverableDefinitionFields,
  deliverableDraftFrom,
  emptyDeliverableDraft,
  serviceDeliverableInput,
  validDeliverableDraft,
  type DeliverableDraft,
} from "@/features/delivery-packages/components/deliverable-definition-fields";
import { useRemovePackageDeliverableMutation } from "@/features/delivery-packages/hooks/use-planning";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { packageReadinessDateLimit } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { useUpdatePackageEngagementMutation } from "@/features/service-engagements/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Input } from "@eventorch/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useEffect, useRef, useState } from "react";

interface EditProviderServiceDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly packagePreparationStartDate: string | null;
  readonly packageReadyByDate: string | null;
  readonly eventStartDate: string | null;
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
  packagePreparationStartDate,
  packageReadyByDate,
  eventStartDate,
  engagement,
  deliverables,
  coordinators,
  ownerOptions,
  currentPackageMemberId,
  onOpenChange,
}: EditProviderServiceDialogProps) {
  const update = useUpdatePackageEngagementMutation(eventId);
  const removeDeliverable = useRemovePackageDeliverableMutation(eventId);
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [completionCheck, setCompletionCheck] = useState("");
  const [deliverableToRemove, setDeliverableToRemove] =
    useState<PackageDeliverable | null>(null);
  const [removedDeliverableIds, setRemovedDeliverableIds] = useState<string[]>(
    [],
  );
  const [deliverableDrafts, setDeliverableDrafts] = useState<
    DeliverableDraft[]
  >([]);
  const [amount, setAmount] = useState("");
  const [coordinatorId, setCoordinatorId] = useState("");
  const [serviceReadyByDate, setServiceReadyByDate] = useState("");
  const [serviceScheduleWindow, setServiceScheduleWindow] = useState<
    PackageScheduleWindow | ""
  >("");
  const initializedEngagementId = useRef<string | null>(null);
  const latestAllowedReadyDate = packageReadinessDateLimit(
    packageReadyByDate,
    eventStartDate,
  );
  const packageWindowIsSet = Boolean(
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    packagePreparationStartDate <= latestAllowedReadyDate,
  );
  const serviceDateOutsidePackageWindow = Boolean(
    serviceReadyByDate &&
    packageWindowIsSet &&
    (serviceReadyByDate < packagePreparationStartDate! ||
      serviceReadyByDate > latestAllowedReadyDate!),
  );
  const deliverableDraftOutsideReadinessWindow = deliverableDrafts.some(
    (draft) =>
      !draft.dueDate ||
      !packagePreparationStartDate ||
      !latestAllowedReadyDate ||
      draft.dueDate < packagePreparationStartDate ||
      draft.dueDate > latestAllowedReadyDate,
  );
  const linkedServiceDeliverables = engagement
    ? deliverables.filter(
        (item) =>
          item.serviceEngagementId === engagement.id &&
          item.status !== "WAIVED" &&
          !removedDeliverableIds.includes(item.id),
      )
    : [];
  const linkedServiceDeliverableDates = [
    ...linkedServiceDeliverables.map(
      (item) =>
        deliverableDrafts.find((draft) => draft.id === item.id)?.dueDate ??
        item.dueDate ??
        "",
    ),
    ...deliverableDrafts
      .filter((draft) => !draft.id)
      .map((draft) => draft.dueDate),
  ];
  const latestLinkedDeliverableDate =
    linkedServiceDeliverableDates.filter(Boolean).sort().at(-1) ?? null;
  const serviceDateBeforeDeliverable = Boolean(
    serviceReadyByDate &&
    latestLinkedDeliverableDate &&
    serviceReadyByDate < latestLinkedDeliverableDate,
  );
  const deliverableDraftAfterService = deliverableDrafts.some((draft) =>
    Boolean(
      draft.dueDate && serviceReadyByDate && draft.dueDate > serviceReadyByDate,
    ),
  );
  const linkedDeliverableOutsidePackageWindow =
    linkedServiceDeliverableDates.some(
      (date) =>
        !date ||
        !packagePreparationStartDate ||
        !latestAllowedReadyDate ||
        date < packagePreparationStartDate ||
        date > latestAllowedReadyDate,
    );
  const serviceReadyByMinimum =
    latestLinkedDeliverableDate &&
    packagePreparationStartDate &&
    latestAllowedReadyDate &&
    latestLinkedDeliverableDate >= packagePreparationStartDate &&
    latestLinkedDeliverableDate <= latestAllowedReadyDate
      ? latestLinkedDeliverableDate
      : packagePreparationStartDate;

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
    setRemovedDeliverableIds([]);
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
    setCoordinatorId(engagement.coordinatorPackageMemberId ?? "");
    setServiceReadyByDate(
      engagement.targetDeliveryDate ?? packageReadyByDate ?? "",
    );
    setServiceScheduleWindow(engagement.scheduleWindow ?? "");
  }, [currentPackageMemberId, deliverables, engagement, packageReadyByDate]);

  const otherDeliverables = engagement
    ? deliverables.filter(
        (item) =>
          item.serviceEngagementId === engagement.id &&
          !removedDeliverableIds.includes(item.id) &&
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
    if (
      !engagement ||
      !serviceScheduleWindow ||
      !packageWindowIsSet ||
      !packagePreparationStartDate ||
      !latestAllowedReadyDate ||
      !serviceReadyByDate ||
      serviceReadyByDate < packagePreparationStartDate ||
      serviceReadyByDate > latestAllowedReadyDate ||
      deliverableDraftOutsideReadinessWindow ||
      linkedDeliverableOutsidePackageWindow ||
      serviceDateBeforeDeliverable ||
      deliverableDraftAfterService
    ) {
      return;
    }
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
        completionCheck: completionCheck.trim() || undefined,
        estimatedAmount: Number(amount),
        coordinatorPackageMemberId: coordinatorId,
        targetDeliveryDate: serviceReadyByDate,
        scheduleWindow: serviceScheduleWindow || undefined,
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
              update.isPending ||
              removeDeliverable.isPending ||
              !name.trim() ||
              !brief.trim() ||
              !amount ||
              Number.isNaN(Number(amount)) ||
              Number(amount) < 0 ||
              !coordinatorId ||
              !packageWindowIsSet ||
              !serviceReadyByDate ||
              !serviceScheduleWindow ||
              serviceDateOutsidePackageWindow ||
              deliverableDraftOutsideReadinessWindow ||
              linkedDeliverableOutsidePackageWindow ||
              serviceDateBeforeDeliverable ||
              deliverableDraftAfterService ||
              (!completionCheck.trim() &&
                deliverableDrafts.length === 0 &&
                otherDeliverables.length === 0) ||
              deliverableDrafts.some((draft) => !validDeliverableDraft(draft))
            }
            isLoading={update.isPending}
            onClick={submit}
          >
            {update.isPending ? "Saving…" : "Save service details"}
          </ActionButton>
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
            Service completion check (optional)
          </FieldLabel>
          <Textarea
            id="edit-provider-service-completion-check"
            value={completionCheck}
            onChange={(event) => setCompletionCheck(event.target.value)}
          />
          <p className="text-xs text-foreground-muted">
            Use this when the provider completes the service without handing
            over a separate output. Otherwise, define one or more service
            deliverables.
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
                  {coordinator.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Event coverage</FieldLabel>
          <Select
            value={serviceScheduleWindow}
            onValueChange={(value) =>
              setServiceScheduleWindow(value as PackageScheduleWindow)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose when this service supports the event" />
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
          <p className="m-0 text-xs text-foreground-muted">
            Event coverage describes when the service is needed. Its readiness
            date must remain inside the package preparation window.
          </p>
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-provider-service-ready-by">
            Service ready by
          </FieldLabel>
          <DatePicker
            disabled={!packageWindowIsSet}
            id="edit-provider-service-ready-by"
            maxDate={latestAllowedReadyDate}
            minDate={serviceReadyByMinimum ?? undefined}
            onChange={setServiceReadyByDate}
            placeholder="Choose when this service must be ready"
            value={serviceReadyByDate}
          />
          {!packageWindowIsSet ? (
            <p className="m-0 text-xs text-danger">
              Set the package readiness window and event start date before
              dating this service.
            </p>
          ) : serviceDateOutsidePackageWindow ? (
            <p className="m-0 text-xs text-danger">
              Choose a date from{" "}
              {formatEventWindowDate(packagePreparationStartDate!)}
              {" through "}
              {formatEventWindowDate(latestAllowedReadyDate!)}. Preparation must
              finish before the event begins.
            </p>
          ) : serviceDateBeforeDeliverable ? (
            <InlineNotice
              title="Service date is before a deliverable due date"
              tone="warning"
            >
              Set this service date to{" "}
              {formatEventWindowDate(latestLinkedDeliverableDate!)} or later, or
              move its deliverables earlier.
            </InlineNotice>
          ) : (
            <p className="m-0 text-xs text-foreground-muted">
              This service can have its own readiness date, as long as it falls
              within the package window and no later than{" "}
              {formatEventWindowDate(latestAllowedReadyDate!)}.
            </p>
          )}
        </Field>
        <section aria-label="Service deliverables" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Icon name="DocumentText" size={16} />
              Service deliverables
            </h3>
            <ActionButton
              type="button"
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
            </ActionButton>
          </div>
          {deliverableDrafts.map((draft, index) => (
            <div
              className="space-y-3 rounded-lg bg-surface-subtle p-4"
              key={draft.id ?? `new-${index}`}
            >
              {!draft.id ||
              deliverables.find((item) => item.id === draft.id)?.status ===
                "DEFINED" ? (
                <div className="flex justify-end">
                  <ActionButton
                    type="button"
                    onClick={() =>
                      draft.id
                        ? setDeliverableToRemove(
                            deliverables.find((item) => item.id === draft.id) ??
                              null,
                          )
                        : setDeliverableDrafts((current) =>
                            current.filter((_, position) => position !== index),
                          )
                    }
                    size="sm"
                    variant="ghost"
                  >
                    {draft.id ? "Remove deliverable" : "Remove draft"}
                  </ActionButton>
                </div>
              ) : null}
              <DeliverableDefinitionFields
                idPrefix={`edit-service-output-${draft.id ?? index}`}
                onChange={(next) => changeDeliverable(index, next)}
                ownerOptions={ownerOptions}
                preparationStartDate={packagePreparationStartDate}
                readyByDate={packageReadyByDate}
                eventStartDate={eventStartDate}
                serviceReadyByDate={serviceReadyByDate}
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
      <ConfirmDialog
        confirmLabel="Remove deliverable"
        description={
          deliverableToRemove
            ? `Remove “${deliverableToRemove.name}” from this service? This is only available before work starts.`
            : undefined
        }
        destructive
        isPending={removeDeliverable.isPending}
        onConfirm={() => {
          if (!deliverableToRemove) return;
          removeDeliverable.mutate(
            {
              packageId,
              deliverableId: deliverableToRemove.id,
            },
            {
              onSuccess: () => {
                setRemovedDeliverableIds((current) => [
                  ...current,
                  deliverableToRemove.id,
                ]);
                setDeliverableDrafts((current) =>
                  current.filter(
                    (draft) => draft.id !== deliverableToRemove.id,
                  ),
                );
                setDeliverableToRemove(null);
                feedback.success("Service deliverable removed");
              },
              onError: (requestError) =>
                feedback.error(
                  requestError,
                  "Unable to remove the service deliverable.",
                ),
            },
          );
        }}
        onOpenChange={(open) => {
          if (!open && !removeDeliverable.isPending) {
            setDeliverableToRemove(null);
          }
        }}
        open={deliverableToRemove !== null}
        pendingLabel="Removing…"
        title="Remove this service deliverable?"
      />
    </AppDialog>
  );
}
