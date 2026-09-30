"use client";

import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { MainButton } from "@eventorch/ui/lib/button";
import { DatePicker } from "@eventorch/ui/lib/inputs";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Switch } from "@eventorch/ui/components/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useRef, useState } from "react";
import { feedback } from "@/lib/tools/feedback";
import { useUpdatePackageDeliverableMutation } from "../../hooks/use-corporate-plan";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import type {
  PackageDeliverable,
  PackageScheduleWindow,
  ServiceEngagement,
} from "../../types/coordination-commercial";
import type { PackageMemberOption } from "./package-team-options";
import { DELIVERABLE_TIMING_LABELS } from "./planner-language";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import {
  formatEventWindowDate,
  isOutsideEventWindow,
} from "./package-readiness-action";

interface EditPackageDeliverableDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly deliverable: PackageDeliverable | null;
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly serviceEngagements: readonly ServiceEngagement[];
  readonly onOpenChange: (open: boolean) => void;
}

/** Edits an unfinished deliverable's definition while preserving its lifecycle history. */
export function EditPackageDeliverableDialog({
  eventId,
  packageId,
  deliverable,
  ownerOptions,
  serviceEngagements,
  onOpenChange,
}: EditPackageDeliverableDialogProps) {
  const update = useUpdatePackageDeliverableMutation(eventId);
  const authorization = useEventAuthorization(eventId);
  const eventStart = authorization.data?.startDate ?? null;
  const eventEnd = authorization.data?.endDate ?? null;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [criteria, setCriteria] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [serviceId, setServiceId] = useState("none");
  const [dueDate, setDueDate] = useState("");
  const [timingProfile, setTimingProfile] =
    useState<PackageScheduleWindow>("PRE_EVENT");
  const [deemedEnabled, setDeemedEnabled] = useState(false);
  const [deemedDays, setDeemedDays] = useState("5");
  const initializedDeliverableId = useRef<string | null>(null);

  const dueOutsideEventWindow =
    eventStart !== null &&
    eventEnd !== null &&
    isOutsideEventWindow(dueDate, eventStart, eventEnd);

  useEffect(() => {
    if (!deliverable) {
      initializedDeliverableId.current = null;
      return;
    }
    if (initializedDeliverableId.current === deliverable.id) return;
    initializedDeliverableId.current = deliverable.id;
    setName(deliverable.name);
    setDescription(deliverable.description ?? "");
    setCriteria(deliverable.acceptanceCriteria);
    setOwnerId(deliverable.ownerPackageMemberId ?? "");
    setServiceId(deliverable.serviceEngagementId ?? "none");
    setDueDate(deliverable.dueDate ?? "");
    setTimingProfile(deliverable.timingProfile);
    setDeemedEnabled(deliverable.deemedAcceptanceEnabled);
    setDeemedDays(String(deliverable.deemedAcceptanceDays));
  }, [deliverable]);

  function submit() {
    if (!deliverable) return;
    update.mutate(
      {
        packageId,
        deliverableId: deliverable.id,
        serviceEngagementId: serviceId === "none" ? undefined : serviceId,
        name: name.trim(),
        description: description.trim() || undefined,
        acceptanceCriteria: criteria.trim(),
        ownerPackageMemberId: ownerId,
        dueDate: dueDate || undefined,
        timingProfile,
        deemedAcceptanceEnabled: deemedEnabled,
        deemedAcceptanceDays: Number(deemedDays),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success("Deliverable updated");
        },
        onError: (error) =>
          feedback.error(error, "Unable to update the deliverable."),
      },
    );
  }

  const invalid =
    !name.trim() ||
    !criteria.trim() ||
    !ownerId ||
    !deemedDays ||
    Number.isNaN(Number(deemedDays)) ||
    Number(deemedDays) < 1;

  return (
    <AppDialog
      className={cn("sm:max-w-lg")}
      footer={
        <div className={cn("flex justify-end gap-2")}>
          <MainButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </MainButton>
          <MainButton
            isDisabled={update.isPending || invalid}
            isLoading={update.isPending}
            onClick={submit}
          >
            {update.isPending ? "Saving…" : "Save changes"}
          </MainButton>
        </div>
      }
      open={deliverable !== null}
      title="Edit deliverable"
      onOpenChange={onOpenChange}
    >
      <div className={cn("space-y-4")}>
        <Field>
          <FieldLabel htmlFor="edit-deliverable-name">Name</FieldLabel>
          <Input
            id="edit-deliverable-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-deliverable-description">Description</FieldLabel>
          <Textarea
            id="edit-deliverable-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="edit-deliverable-criteria">Acceptance criteria</FieldLabel>
          <Textarea
            id="edit-deliverable-criteria"
            value={criteria}
            onChange={(event) => setCriteria(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel>Output owner</FieldLabel>
          <Select value={ownerId} onValueChange={setOwnerId}>
            <SelectTrigger>
              <SelectValue placeholder="Choose who prepares this output" />
            </SelectTrigger>
            <SelectContent>
              {ownerOptions.map((owner) => (
                <SelectItem
                  key={owner.packageMemberId}
                  value={owner.packageMemberId}
                >
                  {owner.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {serviceEngagements.length > 0 ? (
          <Field>
            <FieldLabel>For which service?</FieldLabel>
            <Select value={serviceId} onValueChange={setServiceId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">
                  Package-level (not tied to one service)
                </SelectItem>
                {serviceEngagements.map((service) => (
                  <SelectItem key={service.id} value={service.id}>
                    {service.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        <div className={cn("grid gap-4 sm:grid-cols-2")}>
          <Field>
            <FieldLabel>When is this due?</FieldLabel>
            <Select
              value={timingProfile}
              onValueChange={(value) =>
                setTimingProfile(value as PackageScheduleWindow)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(DELIVERABLE_TIMING_LABELS).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel>Due date</FieldLabel>
            <DatePicker
              onChange={setDueDate}
              placeholder="Select date"
              value={dueDate}
            />
            {dueOutsideEventWindow && eventStart && eventEnd ? (
              <InlineNotice
                title="Outside the event window"
                tone="warn"
              >
                {`This due date falls outside the event (${formatEventWindowDate(eventStart)} – ${formatEventWindowDate(eventEnd)}). It can still be saved, but confirm the date is intentional.`}
              </InlineNotice>
            ) : null}
          </Field>
        </div>
        <div className={cn("flex items-start justify-between gap-3")}>
          <div className={cn("space-y-0.5")}>
            <Label htmlFor="edit-deliverable-deemed">
              Allow auto-accept if left unreviewed
            </Label>
            <p className={cn("text-xs text-foreground-muted")}>
              When enabled, a submitted output can be accepted automatically
              after the selected number of days.
            </p>
          </div>
          <Switch
            id="edit-deliverable-deemed"
            checked={deemedEnabled}
            onCheckedChange={setDeemedEnabled}
          />
        </div>
        {deemedEnabled ? (
          <Field>
            <FieldLabel htmlFor="edit-deliverable-deemed-days">
              Days before auto-accept
            </FieldLabel>
            <Input
              id="edit-deliverable-deemed-days"
              min="1"
              type="number"
              value={deemedDays}
              onChange={(event) => setDeemedDays(event.target.value)}
            />
          </Field>
        ) : null}
      </div>
    </AppDialog>
  );
}
