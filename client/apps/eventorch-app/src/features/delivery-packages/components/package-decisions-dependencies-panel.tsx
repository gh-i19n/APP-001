"use client";

import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";

import {
  useAssignPackageDecisionOwnerMutation,
  useCreatePackageDecisionMutation,
  useResolvePackageDecisionMutation,
} from "@/features/delivery-packages/hooks/use-planning";
import { formatEventWindowDate } from "@/features/delivery-packages/utilities/package-readiness-action";
import { latestPackageReadyDate } from "@/features/delivery-packages/utilities/package-schedule-phase";
import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import { PACKAGE_DEPENDENCY_STATUS_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import { feedback } from "@/infrastructure/services/feedback";
import type {
  DeliveryPackage,
  PackageDecision,
} from "@eventorch/api/contracts/coordination-commercial";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { DatePicker } from "@eventorch/ui/components/inputs/index";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { TextInput } from "@eventorch/ui/components/form-controls";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

type DecisionDialogState =
  | { readonly kind: "create" }
  | { readonly kind: "decide"; readonly decision: PackageDecision }
  | { readonly kind: "waive"; readonly decision: PackageDecision }
  | null;

interface PackageDecisionsDependenciesPanelProps {
  readonly eventId: string;
  readonly eventStartDate: string | null;
  readonly deliveryPackage: DeliveryPackage;
  readonly canManagePackage: boolean;
  readonly coordinators: readonly PackageMemberOption[];
  readonly ownerNameById: ReadonlyMap<string, string>;
  readonly packageNameById: ReadonlyMap<string, string>;
  readonly showDependencies?: boolean;
}

/** Formats an ISO date for compact planner-facing responsibility rows. */
function formatDate(
  value: string,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  return (
    formatViewerCalendarDate(
      value,
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      },
      viewerTime,
    ) ?? "\u2014"
  );
}

/**
 * Presents the package's open choices and sequencing obligations together.
 * Decisions are resolved here; dependency structure remains governed by the
 * canonical graph, while enabling-package responsibility can be reassigned.
 */
export function PackageDecisionsDependenciesPanel({
  eventId,
  eventStartDate,
  deliveryPackage,
  canManagePackage,
  coordinators,
  ownerNameById,
  packageNameById,
  showDependencies = true,
}: PackageDecisionsDependenciesPanelProps) {
  const viewerTime = useViewerDateTimeContext();
  const createDecision = useCreatePackageDecisionMutation(eventId);
  const assignDecisionOwner = useAssignPackageDecisionOwnerMutation(eventId);
  const resolveDecision = useResolvePackageDecisionMutation(eventId);
  const [dialog, setDialog] = useState<DecisionDialogState>(null);
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [resolution, setResolution] = useState("");
  const packageWindowIsSet = Boolean(
    deliveryPackage.targetStartDate &&
    deliveryPackage.targetEndDate &&
    deliveryPackage.targetStartDate <= deliveryPackage.targetEndDate,
  );
  const latestEventReadyDate = latestPackageReadyDate(eventStartDate);
  const decisionDueDateOutsideWindow = Boolean(
    dueDate &&
    packageWindowIsSet &&
    (dueDate < deliveryPackage.targetStartDate! ||
      dueDate > deliveryPackage.targetEndDate! ||
      !eventStartDate ||
      dueDate >= eventStartDate),
  );
  const latestDecisionDate = [
    deliveryPackage.targetEndDate,
    latestEventReadyDate ?? null,
  ]
    .filter((date): date is string => date !== null)
    .sort()[0];
  const openDecisions = deliveryPackage.decisions.filter(
    (decision) => decision.status === "OPEN",
  );
  const overdueDecisions = openDecisions.filter(
    (decision) => decision.overdue === true,
  );

  /** Opens a clean create journey without carrying fields from an earlier attempt. */
  function openCreate() {
    setTitle("");
    setContext("");
    setOwnerId("");
    setDueDate("");
    setDialog({ kind: "create" });
  }

  /** Opens the terminal decision or waiver step with an empty explanation. */
  function openResolution(kind: "decide" | "waive", decision: PackageDecision) {
    setResolution("");
    setDialog({ kind, decision });
  }

  /** Creates the decision and only dismisses the journey after server success. */
  async function submitCreate() {
    try {
      await createDecision.mutateAsync({
        packageId: deliveryPackage.id,
        title: title.trim(),
        context: context.trim() || undefined,
        ownerPackageMemberId: ownerId,
        dueDate,
      });
      setDialog(null);
      feedback.success("Package decision opened");
    } catch (error) {
      feedback.error(error, "Unable to open this package decision.");
    }
  }

  /** Records a terminal outcome while keeping the dialog open after failure. */
  async function submitResolution() {
    if (!dialog || dialog.kind === "create") return;
    try {
      await resolveDecision.mutateAsync({
        packageId: deliveryPackage.id,
        decisionId: dialog.decision.id,
        action: dialog.kind,
        resolution: resolution.trim(),
      });
      setDialog(null);
      feedback.success(
        dialog.kind === "decide" ? "Decision recorded" : "Decision waived",
      );
    } catch (error) {
      feedback.error(error, "Unable to resolve this package decision.");
    }
  }

  const mutationPending = assignDecisionOwner.isPending;

  return (
    <section className={cn("space-y-8")}>
      {overdueDecisions.length > 0 ? (
        <InlineNotice
          title={`${overdueDecisions.length} overdue decision${overdueDecisions.length === 1 ? "" : "s"}`}
          tone="danger"
        >
          The named coordinator must record an outcome or explain why the
          decision is no longer needed.
        </InlineNotice>
      ) : null}

      <section>
        <div className={cn("flex items-center justify-between gap-3")}>
          <div>
            <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
              Package decisions
            </h3>
            <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
              Choices the team must make to keep this outcome moving.
            </p>
          </div>
          {canManagePackage ? (
            <ActionButton
              type="button"
              size="sm"
              variant="primary"
              onClick={openCreate}
            >
              Add decision
            </ActionButton>
          ) : null}
        </div>

        <div className={cn("mt-3 space-y-2")}>
          {deliveryPackage.decisions.length === 0 ? (
            <InlineNotice title="No package decisions are open" tone="info">
              Add a decision when progress depends on a named internal choice.
            </InlineNotice>
          ) : (
            deliveryPackage.decisions.map((decision) => {
              const isOpen = decision.status === "OPEN";
              return (
                <article
                  className={cn(
                    "rounded-lg bg-surface-subtle p-4 border border-border",
                  )}
                  key={decision.id}
                >
                  <div className={cn("flex items-start justify-between gap-3")}>
                    <div className={cn("min-w-0")}>
                      <h4
                        className={cn(
                          "m-0 text-sm font-medium text-foreground",
                        )}
                      >
                        {decision.title}
                      </h4>
                      {decision.context ? (
                        <p
                          className={cn(
                            "m-0 mt-1 text-xs leading-relaxed text-foreground-muted",
                          )}
                        >
                          {decision.context}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={cn("shrink-0 text-xs text-foreground-muted")}
                    >
                      {decision.status === "OPEN"
                        ? `Needed ${formatDate(decision.dueDate, viewerTime)}`
                        : decision.status.toLowerCase()}
                    </span>
                  </div>

                  <div className={cn("mt-3")}>
                    {isOpen && canManagePackage ? (
                      <SelectControl
                        disabled={mutationPending}
                        value={decision.ownerPackageMemberId}
                        onValueChange={(nextOwnerId) =>
                          assignDecisionOwner.mutate(
                            {
                              packageId: deliveryPackage.id,
                              decisionId: decision.id,
                              ownerPackageMemberId: nextOwnerId,
                            },
                            {
                              onError: (error) =>
                                feedback.error(
                                  error,
                                  "Unable to reassign this decision.",
                                ),
                            },
                          )
                        }
                      >
                        <SelectControlTrigger className={cn("w-full text-xs")}>
                          <SelectControlValue />
                        </SelectControlTrigger>
                        <SelectControlContent>
                          {coordinators.map((coordinator) => (
                            <SelectControlItem
                              key={coordinator.packageMemberId}
                              value={coordinator.packageMemberId}
                            >
                              {coordinator.name} — {coordinator.responsibility}
                            </SelectControlItem>
                          ))}
                        </SelectControlContent>
                      </SelectControl>
                    ) : (
                      <p className={cn("m-0 text-xs text-foreground-muted")}>
                        Owner:{" "}
                        {ownerNameById.get(decision.ownerPackageMemberId) ??
                          "Former package member"}
                      </p>
                    )}
                  </div>

                  {decision.resolution ? (
                    <InlineNotice
                      className={cn("mt-3")}
                      title="Recorded outcome"
                      tone="success"
                    >
                      {decision.resolution}
                    </InlineNotice>
                  ) : null}

                  {isOpen && canManagePackage ? (
                    <div className={cn("mt-3 flex flex-wrap gap-2")}>
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="primary"
                        onClick={() => openResolution("decide", decision)}
                      >
                        Record decision
                      </ActionButton>
                      <ActionButton
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => openResolution("waive", decision)}
                      >
                        Waive
                      </ActionButton>
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </section>

      {showDependencies ? (
        <section>
          <div className={cn("flex items-baseline justify-between gap-3")}>
            <div>
              <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
                Dependencies
              </h3>
              <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                What this package enables, and what it must wait for.
              </p>
            </div>
            <ActionButton
              type="button"
              href={`/events/${eventId}/coordination/master-plan/fullscreen`}
              size="sm"
              variant="outline"
            >
              Open dependency plan
            </ActionButton>
          </div>

          <div className={cn("mt-3 space-y-2")}>
            {deliveryPackage.dependencies.length === 0 ? (
              <InlineNotice
                title="No package dependencies recorded"
                tone="info"
              >
                Use the dependency plan to connect this package to another event
                outcome.
              </InlineNotice>
            ) : (
              deliveryPackage.dependencies.map((dependency) => {
                const outgoing =
                  dependency.predecessorPackageId === deliveryPackage.id;
                const otherPackageId = outgoing
                  ? dependency.successorPackageId
                  : dependency.predecessorPackageId;
                return (
                  <article
                    className={cn(
                      "rounded-lg bg-surface-subtle p-4 border border-border",
                    )}
                    key={dependency.id}
                  >
                    <div
                      className={cn("flex items-start justify-between gap-3")}
                    >
                      <div className={cn("min-w-0")}>
                        <p
                          className={cn(
                            "m-0 text-sm font-medium text-foreground",
                          )}
                        >
                          {dependency.blocking
                            ? outgoing
                              ? "Provides work needed by"
                              : "Waiting for work from"
                            : "Coordinates with"}{" "}
                          {packageNameById.get(otherPackageId) ??
                            "another package"}
                        </p>
                        <p
                          className={cn(
                            "m-0 mt-1 text-xs text-foreground-muted",
                          )}
                        >
                          <span
                            className={cn("font-medium text-foreground-muted")}
                          >
                            Handoff requirement:{" "}
                          </span>
                          {dependency.reason?.trim() ||
                            "No handoff requirement was recorded."}
                        </p>
                      </div>
                      <StatusPill
                        className={cn(
                          "h-5 shrink-0 px-1.5 py-0 text-xs font-normal",
                        )}
                        variant={
                          dependency.status === "ACTIVE"
                            ? "warning"
                            : dependency.status === "SATISFIED"
                              ? "success"
                              : "secondary"
                        }
                      >
                        {PACKAGE_DEPENDENCY_STATUS_LABELS[dependency.status]}
                      </StatusPill>
                    </div>

                    <p className={cn("m-0 mt-3 text-xs text-foreground-muted")}>
                      Handoff owner:{" "}
                      {dependency.ownerPackageMemberId
                        ? (ownerNameById.get(dependency.ownerPackageMemberId) ??
                          "Former package member")
                        : "Not assigned"}
                    </p>
                    {dependency.fulfillmentNote ? (
                      <p
                        className={cn(
                          "m-0 mt-2 break-words text-xs leading-relaxed text-foreground-muted",
                        )}
                      >
                        Planner note: {dependency.fulfillmentNote}
                      </p>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>
        </section>
      ) : null}

      <AppDialog
        className={cn("sm:max-w-lg")}
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              type="button"
              variant="ghost"
              onClick={() => setDialog(null)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              isDisabled={
                dialog?.kind === "create"
                  ? !title.trim() ||
                    !ownerId ||
                    !dueDate ||
                    !packageWindowIsSet ||
                    decisionDueDateOutsideWindow ||
                    createDecision.isPending
                  : !resolution.trim() || resolveDecision.isPending
              }
              isLoading={createDecision.isPending || resolveDecision.isPending}
              onClick={() =>
                void (dialog?.kind === "create"
                  ? submitCreate()
                  : submitResolution())
              }
            >
              {dialog?.kind === "create"
                ? "Open decision"
                : dialog?.kind === "decide"
                  ? "Record outcome"
                  : "Waive decision"}
            </ActionButton>
          </div>
        }
        open={dialog !== null}
        title={
          dialog?.kind === "create"
            ? "Add package decision"
            : dialog?.kind === "decide"
              ? "Record decision outcome"
              : "Waive package decision"
        }
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDialog(null);
        }}
      >
        {dialog?.kind === "create" ? (
          <div className={cn("space-y-4")}>
            <FormControl className={cn("")}>
              <FormControlLabel htmlFor="package-decision-title">
                Decision needed
              </FormControlLabel>
              <TextInput
                id="package-decision-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </FormControl>
            <FormControl className={cn("")}>
              <FormControlLabel htmlFor="package-decision-context">
                Why it matters
              </FormControlLabel>
              <TextAreaInput
                id="package-decision-context"
                value={context}
                onChange={(event) => setContext(event.target.value)}
              />
            </FormControl>
            <FormControl className={cn("")}>
              <FormControlLabel>Decision owner</FormControlLabel>
              <SelectControl value={ownerId} onValueChange={setOwnerId}>
                <SelectControlTrigger className={cn("w-full")}>
                  <SelectControlValue placeholder="Choose service coordinator" />
                </SelectControlTrigger>
                <SelectControlContent>
                  {coordinators.map((coordinator) => (
                    <SelectControlItem
                      key={coordinator.packageMemberId}
                      value={coordinator.packageMemberId}
                    >
                      {coordinator.name} — {coordinator.responsibility}
                    </SelectControlItem>
                  ))}
                </SelectControlContent>
              </SelectControl>
            </FormControl>
            <FormControl className={cn("")}>
              <FormControlLabel>Needed by</FormControlLabel>
              <DatePicker
                disabled={!packageWindowIsSet || !eventStartDate}
                maxDate={latestDecisionDate}
                minDate={deliveryPackage.targetStartDate ?? undefined}
                onChange={setDueDate}
                placeholder="Select date inside the package window"
                value={dueDate}
              />
              {!packageWindowIsSet || !eventStartDate ? (
                <InlineNotice
                  title="Set the package readiness window first"
                  tone="warning"
                >
                  Decision deadlines must fall within the package window and
                  before the event.
                </InlineNotice>
              ) : decisionDueDateOutsideWindow ? (
                <InlineNotice
                  title="Deadline is outside the readiness window"
                  tone="warning"
                >
                  {`Choose a date from ${formatEventWindowDate(deliveryPackage.targetStartDate!)} through ${formatEventWindowDate(latestDecisionDate ?? deliveryPackage.targetEndDate!)}.`}
                </InlineNotice>
              ) : null}
            </FormControl>
          </div>
        ) : dialog ? (
          <div className={cn("space-y-3")}>
            <InlineNotice title={dialog.decision.title} tone="info">
              {dialog.kind === "decide"
                ? "Record the choice the package team will now follow."
                : "Explain why this choice is no longer required."}
            </InlineNotice>
            <FormControl className={cn("")}>
              <FormControlLabel htmlFor="package-decision-resolution">
                {dialog.kind === "decide"
                  ? "Decision outcome"
                  : "Waiver reason"}
              </FormControlLabel>
              <TextAreaInput
                id="package-decision-resolution"
                value={resolution}
                onChange={(event) => setResolution(event.target.value)}
              />
            </FormControl>
          </div>
        ) : null}
      </AppDialog>
    </section>
  );
}
