"use client";

import type { PackageMemberOption } from "@/features/delivery-packages/utilities/package-team-options";
import {
  DELIVERABLE_STATUS_LABELS,
  DELIVERABLE_TIMING_LABELS,
  plannerLabel,
  } from "@/features/delivery-packages/utilities/planner-language";
import type {
  PackageDeliverable,
  PackageDeliverableStatus,
  } from "@eventorch/api/contracts/coordination-commercial";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import {
  calendarDaysUntilViewerInstant,
  formatViewerCalendarDate,
  type DateTimeContext,
  } from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuGroup,
  ActionMenuItem,
  ActionMenuTrigger,
  } from "@eventorch/ui/components/menu-composition";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
  } from "@eventorch/ui/components/select-control";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import { useState, type ReactNode } from "react";

/** Turns an ISO date into a short human month/day/year, or null if absent. */
function formatDate(
  iso: string | null,
  viewerTime: DateTimeContext | null,
): string | null {
  return formatViewerCalendarDate(
    iso,
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    },
    viewerTime,
  );
}

/**
 * Renders the human-friendly countdown to a submitted deliverable's automatic
 * acceptance. Returns null when there is nothing to count down to (not
 * submitted, or deemed-acceptance is off). "Today"/"tomorrow" read more
 * naturally than "in 0 days"; overdue deadlines are stated explicitly.
 */
function deemedCountdown(
  iso: string | null,
  viewerTime: DateTimeContext | null,
): string | null {
  if (!iso) return null;
  const days = calendarDaysUntilViewerInstant(iso, new Date(), viewerTime);
  if (days === null) return null;
  if (days < 0) return "Auto-acceptance is overdue";
  if (days === 0) return "Auto-accepts today";
  if (days === 1) return "Auto-accepts tomorrow";
  return `Auto-accepts in ${days} days`;
}

// One restrained text colour per deliverable state — no pills. Approved work
// reads success; changes-requested reads warning; work that is ready for the
// planner's review reads primary; everything still in progress stays quiet.
const STATUS_TONE: Record<PackageDeliverableStatus, string> = {
  ACCEPTED: "text-success",
  CHANGES_REQUIRED: "text-warning",
  SUBMITTED: "text-primary",
  IN_PROGRESS: "text-foreground-muted",
  DEFINED: "text-foreground-muted",
  WAIVED: "text-foreground-muted",
};

interface DeliverableWorkflowActionsProps {
  readonly canStartWork: boolean;
  readonly canSubmit: boolean;
  readonly canDecide: boolean;
  readonly deliverable: PackageDeliverable;
  readonly pending: boolean;
  readonly onStartWork?: (deliverable: PackageDeliverable) => void;
  readonly onSubmit: (deliverable: PackageDeliverable) => void;
  readonly onAccept: (deliverable: PackageDeliverable) => void;
  readonly onRequestChanges: (deliverable: PackageDeliverable) => void;
}

function DeliverableWorkflowActions({
  canStartWork,
  canSubmit,
  canDecide,
  deliverable,
  pending,
  onStartWork,
  onSubmit,
  onAccept,
  onRequestChanges,
}: DeliverableWorkflowActionsProps) {
  if (!canStartWork && !canSubmit && !canDecide) return null;

  return (
    <div className={cn("mt-6 flex flex-wrap justify-end gap-2")}>
      {canStartWork ? (
        <ActionButton
          type="button"
          size="sm"
          variant="secondary"
          isDisabled={pending}
          onClick={() => onStartWork?.(deliverable)}
        >
          {deliverable.status === "CHANGES_REQUIRED"
            ? "Resume work"
            : "Start work"}
        </ActionButton>
      ) : null}
      {canSubmit ? (
        <ActionButton
          type="button"
          size="sm"
          variant="secondary"
          isDisabled={pending}
          onClick={() => onSubmit(deliverable)}
        >
          Mark submitted
        </ActionButton>
      ) : null}
      {canDecide ? (
        <ActionButton
          type="button"
          size="sm"
          variant="primary"
          isDisabled={pending}
          onClick={() => onAccept(deliverable)}
        >
          Accept output
        </ActionButton>
      ) : null}
      {canDecide ? (
        <ActionButton
          type="button"
          size="sm"
          variant="ghost"
          isDisabled={pending}
          onClick={() => onRequestChanges(deliverable)}
        >
          Request changes
        </ActionButton>
      ) : null}
    </div>
  );
}

interface DeliverableOwnerProps {
  readonly deliverable: PackageDeliverable;
  readonly canManageDelivery: boolean;
  readonly isTerminal: boolean;
  readonly pending: boolean;
  readonly ownerOptions: readonly PackageMemberOption[];
  readonly ownerNameById?: ReadonlyMap<string, string>;
  readonly onAssignOwner?: (
    deliverable: PackageDeliverable,
    ownerPackageMemberId: string,
  ) => void;
}

function DeliverableOwner({
  deliverable,
  canManageDelivery,
  isTerminal,
  pending,
  ownerOptions,
  ownerNameById,
  onAssignOwner,
}: DeliverableOwnerProps) {
  if (canManageDelivery && !isTerminal && onAssignOwner) {
    return (
      <SelectControl
        disabled={pending}
        value={deliverable.ownerPackageMemberId ?? undefined}
        onValueChange={(value) => onAssignOwner(deliverable, value)}
      >
        <SelectControlTrigger
          size="sm"
          className={cn("w-full text-xs sm:w-auto sm:min-w-52")}
        >
          <SelectControlValue placeholder="Choose output owner" />
        </SelectControlTrigger>
        <SelectControlContent>
          {ownerOptions.map((owner) => (
            <SelectControlItem
              key={owner.packageMemberId}
              value={owner.packageMemberId}
            >
              {owner.name}
            </SelectControlItem>
          ))}
        </SelectControlContent>
      </SelectControl>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs text-foreground-muted",
      )}
    >
      <Icon name="Profile" size={14} />
      Owner:{" "}
      {deliverable.ownerPackageMemberId
        ? (ownerNameById?.get(deliverable.ownerPackageMemberId) ??
          "Former package member")
        : "Not assigned"}
    </span>
  );
}

interface DeliverableMenuProps {
  readonly canEdit: boolean;
  readonly canRemove: boolean;
  readonly canWaive: boolean;
  readonly deliverable: PackageDeliverable;
  readonly pending: boolean;
  readonly onEdit?: (deliverable: PackageDeliverable) => void;
  readonly onRemove?: (deliverable: PackageDeliverable) => void;
  readonly onWaive: (deliverable: PackageDeliverable) => void;
}

function DeliverableMenu({
  canEdit,
  canRemove,
  canWaive,
  deliverable,
  pending,
  onEdit,
  onRemove,
  onWaive,
}: DeliverableMenuProps) {
  if (!canEdit && !canRemove && !canWaive) return null;

  return (
    <ActionMenuRoot>
      <ActionMenuTrigger asChild>
        <ActionButton
          type="button"
          aria-label={`Actions for ${deliverable.name}`}
          title={`Actions for ${deliverable.name}`}
          size="icon"
          variant="ghost"
          className="size-7"
        >
          <Icon name="MoreHorizontal" size={14} />
        </ActionButton>
      </ActionMenuTrigger>
      <ActionMenuContent align="end" className="p-0">
        <ActionMenuGroup>
          {canEdit ? (
            <ActionMenuItem
              className="text-xs"
              onSelect={() => onEdit?.(deliverable)}
            >
              <Icon name="Edit" className="size-3" />
              Edit deliverable
            </ActionMenuItem>
          ) : null}
          {canWaive ? (
            <ActionMenuItem
              className="text-xs"
              disabled={pending}
              onSelect={() => onWaive(deliverable)}
            >
              <Icon name="CloseCircle" className="size-3" />
              Waive deliverable
            </ActionMenuItem>
          ) : null}
          {canRemove ? (
            <ActionMenuItem
              className="text-xs text-danger focus:text-danger"
              onSelect={() => onRemove?.(deliverable)}
            >
              <Icon name="Trash" className="size-3" />
              Remove draft deliverable
            </ActionMenuItem>
          ) : null}
        </ActionMenuGroup>
      </ActionMenuContent>
    </ActionMenuRoot>
  );
}

export interface ServiceDeliverablesPanelProps {
  /** This service's deliverables (already filtered to the engagement). */
  readonly deliverables: readonly PackageDeliverable[];
  /**
   * Optional heading for the section. Defaults to "Deliverables" (the Service
   * Workspace's single-service view); the package workspace passes "Expected
   * deliverables" because there it spans every service in the package.
   */
  readonly heading?: string;
  /**
   * When the list spans more than one service (the package view), pass a map
   * from engagement id → name so each row can name the service it belongs to.
   * Omit it in the single-service view, where the owning service is already the
   * page. A row with no engagement uses the package's event timeline end date.
   */
  readonly engagementNameById?: ReadonlyMap<string, string>;
  /** Optional action rendered in the section header, e.g. "Add deliverable". */
  readonly headerAction?: ReactNode;
  /** Can the viewer reassign unfinished outputs? Backed by MANAGE_ASSIGNED_DELIVERY. */
  readonly canManageDelivery: boolean;
  /**
   * Can the viewer make acceptance decisions (accept / request changes /
   * waive)? Backed by ACCEPT_PACKAGE_OUTPUT.
   */
  readonly canAcceptOutputs: boolean;
  /** Package membership belonging to the signed-in user, used for owner-only submission. */
  readonly currentPackageMemberId?: string | null;
  /** Active package members who may prepare an unfinished output. */
  readonly ownerOptions?: readonly PackageMemberOption[];
  /** Resolves membership identity to the person's display name. */
  readonly ownerNameById?: ReadonlyMap<string, string>;
  /** Moves preparation responsibility without changing deliverable state. */
  readonly onAssignOwner?: (
    deliverable: PackageDeliverable,
    ownerPackageMemberId: string,
  ) => void;
  /** Marks the provider's output as handed over for review. */
  readonly onSubmit: (deliverable: PackageDeliverable) => void;
  /** Starts or resumes preparation for the assigned owner. */
  readonly onStartWork?: (deliverable: PackageDeliverable) => void;
  /** Signs the output off against its acceptance criteria. */
  readonly onAccept: (deliverable: PackageDeliverable) => void;
  /** Opens the reason-capturing "request changes" flow (owned by the caller). */
  readonly onRequestChanges: (deliverable: PackageDeliverable) => void;
  /** Opens the reason-capturing "waive" flow (owned by the caller). */
  readonly onWaive: (deliverable: PackageDeliverable) => void;
  /** Opens the definition editor for an unfinished deliverable. */
  readonly onEdit?: (deliverable: PackageDeliverable) => void;
  /** Removes an unstarted deliverable from the editable package. */
  readonly onRemove?: (deliverable: PackageDeliverable) => void;
  /** True while any deliverable mutation is in flight, to disable the row's actions. */
  readonly pending: boolean;
  /** Enables a local Cards/Table switch in the package workspace. */
  readonly allowLayoutSwitch?: boolean;
  readonly defaultLayout?: "cards" | "table";
}

/**
 * The "what this service must produce" list, now actionable (Slice 2). The
 * overview card keeps only the facts needed to identify, hand over, and review
 * an output. Secondary policy and narrative detail stays in the deliverable's
 * destination view rather than competing with the next action here.
 *
 * The panel stays a pure projection: it raises intent through `on*` callbacks
 * and never owns a mutation or a dialog, so both the Service Workspace and the
 * package workspace can reuse it with their own page-level state.
 */
export function ServiceDeliverablesPanel({
  deliverables,
  heading = "Deliverables",
  engagementNameById,
  headerAction,
  canManageDelivery,
  canAcceptOutputs,
  currentPackageMemberId = null,
  ownerOptions = [],
  ownerNameById,
  onAssignOwner,
  onSubmit,
  onStartWork,
  onAccept,
  onRequestChanges,
  onWaive,
  onEdit,
  onRemove,
  pending,
  allowLayoutSwitch = false,
  defaultLayout = "cards",
}: ServiceDeliverablesPanelProps) {
  const [layout, setLayout] = useState<"cards" | "table">(defaultLayout);
  const viewerTime = useViewerDateTimeContext();

  const items = deliverables.map((deliverable) => {
    const due = formatDate(deliverable.dueDate, viewerTime);
    const countdown =
      deliverable.status === "SUBMITTED"
        ? deemedCountdown(deliverable.deemedDeadline, viewerTime)
        : null;
    // Which state transitions the row offers, from the backend's guard:
    // submit from not-yet-submitted; accept/request-changes only once
    // submitted; waive from any non-terminal state.
    const isTerminal =
      deliverable.status === "ACCEPTED" || deliverable.status === "WAIVED";
    const canSubmit =
      deliverable.ownerPackageMemberId === currentPackageMemberId &&
      (deliverable.status === "DEFINED" ||
        deliverable.status === "IN_PROGRESS" ||
        deliverable.status === "CHANGES_REQUIRED");
    const canStartWork =
      Boolean(onStartWork) &&
      deliverable.ownerPackageMemberId === currentPackageMemberId &&
      (deliverable.status === "DEFINED" ||
        deliverable.status === "CHANGES_REQUIRED");
    const canDecide = canAcceptOutputs && deliverable.status === "SUBMITTED";
    const canWaive = canAcceptOutputs && !isTerminal;
    const canEdit =
      Boolean(onEdit) &&
      deliverable.ownerPackageMemberId !== currentPackageMemberId &&
      !isTerminal &&
      deliverable.status !== "SUBMITTED";
    const canRemove =
      canManageDelivery &&
      deliverable.status === "DEFINED" &&
      Boolean(onRemove);

    if (layout === "table") {
      return (
        <tr key={deliverable.id}>
          <RecordTableCell className="whitespace-normal px-5 py-4 align-top">
            <span className="font-medium text-foreground">
              {deliverable.name}
            </span>
            {engagementNameById ? (
              <p className="mt-1 text-xs text-foreground-muted">
                {deliverable.serviceEngagementId
                  ? (engagementNameById.get(deliverable.serviceEngagementId) ??
                    "Unknown service")
                  : DELIVERABLE_TIMING_LABELS[deliverable.timingProfile]}
              </p>
            ) : null}
            <details className="mt-2 text-xs text-foreground-muted">
              <summary className="cursor-pointer">Acceptance criteria</summary>
              <p className="mt-1 whitespace-normal leading-relaxed">
                {deliverable.acceptanceCriteria}
              </p>
            </details>
          </RecordTableCell>
          <RecordTableCell className="px-5 py-4 align-top">
            <DeliverableOwner
              deliverable={deliverable}
              canManageDelivery={canManageDelivery}
              isTerminal={isTerminal}
              pending={pending}
              ownerOptions={ownerOptions}
              ownerNameById={ownerNameById}
              onAssignOwner={onAssignOwner}
            />
          </RecordTableCell>
          <RecordTableCell className="whitespace-nowrap px-5 py-4 align-top text-xs text-foreground-muted">
            {due ? `Due ${due}` : "No due date"}
          </RecordTableCell>
          <RecordTableCell className="px-5 py-4 align-top">
            <span
              className={cn(
                "text-xs font-medium",
                STATUS_TONE[deliverable.status],
              )}
            >
              {plannerLabel(DELIVERABLE_STATUS_LABELS, deliverable.status)}
            </span>
            {countdown ? (
              <p className="mt-1 text-xs text-primary">{countdown}</p>
            ) : null}
          </RecordTableCell>
          <RecordTableCell className="px-5 py-4 text-right align-top">
            <div className="flex items-start justify-end gap-2">
              <div className="[&>div]:mt-0">
                <DeliverableWorkflowActions
                  canStartWork={canStartWork}
                  canSubmit={canSubmit}
                  canDecide={canDecide}
                  deliverable={deliverable}
                  pending={pending}
                  onStartWork={onStartWork}
                  onSubmit={onSubmit}
                  onAccept={onAccept}
                  onRequestChanges={onRequestChanges}
                />
              </div>
              <DeliverableMenu
                canEdit={canEdit}
                canRemove={canRemove}
                canWaive={canWaive}
                deliverable={deliverable}
                pending={pending}
                onEdit={onEdit}
                onRemove={onRemove}
                onWaive={onWaive}
              />
            </div>
          </RecordTableCell>
        </tr>
      );
    }

    return (
      <div
        className={cn("rounded-xl bg-surface p-4 border border-border")}
        key={deliverable.id}
      >
        <div className={cn("flex items-start justify-between gap-4")}>
          <div className={cn("flex min-w-0 items-start gap-2")}>
            <div className={cn("min-w-0")}>
              <p
                className={cn(
                  "m-0 min-w-0 text-sm font-semibold text-foreground",
                )}
              >
                {deliverable.name}
              </p>

              {engagementNameById ? (
                <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                  {deliverable.serviceEngagementId
                    ? (engagementNameById.get(
                        deliverable.serviceEngagementId,
                      ) ?? "Unknown service")
                    : DELIVERABLE_TIMING_LABELS[deliverable.timingProfile]}
                </p>
              ) : null}
            </div>
          </div>
          <div className={cn("flex shrink-0 items-center gap-2")}>
            <span
              className={cn(
                "text-xs font-medium",
                STATUS_TONE[deliverable.status] ?? "text-foreground-muted",
              )}
            >
              {plannerLabel(DELIVERABLE_STATUS_LABELS, deliverable.status)}
            </span>
            <DeliverableMenu
              canEdit={canEdit}
              canRemove={canRemove}
              canWaive={canWaive}
              deliverable={deliverable}
              pending={pending}
              onEdit={onEdit}
              onRemove={onRemove}
              onWaive={onWaive}
            />
          </div>
        </div>
        <div className="bg-surface-subtle p-4 mt-4 rounded-lg">
          <p className={cn("m-0 text-xs font-medium text-foreground")}>
            Accepted when
          </p>
          <p className="m-0 mt-1 text-xs leading-relaxed text-foreground-muted">
            {deliverable.acceptanceCriteria}
          </p>
        </div>

        {countdown ? (
          <p className={cn("m-0 mt-2 text-xs font-medium text-primary")}>
            {countdown}
          </p>
        ) : null}

        <div
          className={cn(
            "flex mt-2 flex-wrap items-center justify-between gap-x-4 gap-y-2",
          )}
        >
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs text-foreground-muted",
            )}
          >
            <Icon name="Calendar" size={14} />
            {due ? `Due ${due}` : "No due date"}
          </span>
          <DeliverableOwner
            deliverable={deliverable}
            canManageDelivery={canManageDelivery}
            isTerminal={isTerminal}
            pending={pending}
            ownerOptions={ownerOptions}
            ownerNameById={ownerNameById}
            onAssignOwner={onAssignOwner}
          />
        </div>

        <DeliverableWorkflowActions
          canStartWork={canStartWork}
          canSubmit={canSubmit}
          canDecide={canDecide}
          deliverable={deliverable}
          pending={pending}
          onStartWork={onStartWork}
          onSubmit={onSubmit}
          onAccept={onAccept}
          onRequestChanges={onRequestChanges}
        />
      </div>
    );
  });

  return (
    <section>
      <div className={cn("flex flex-wrap items-center justify-between gap-3")}>
        <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
          {heading}
        </h3>
        <div className={cn("flex flex-wrap items-center gap-2")}>
          {allowLayoutSwitch && deliverables.length > 0 ? (
            <ActionMenuRoot>
              <ActionMenuTrigger asChild>
                <ActionButton
                  type="button"
                  aria-label="Deliverables view"
                  icon={<Icon name="Element3" size={14} />}
                  isLeftIconVisible
                  size="sm"
                  variant="outline"
                >
                  View
                </ActionButton>
              </ActionMenuTrigger>
              <ActionMenuContent align="end">
                <ActionMenuItem onSelect={() => setLayout("cards")}>
                  Cards
                </ActionMenuItem>
                <ActionMenuItem onSelect={() => setLayout("table")}>
                  Table
                </ActionMenuItem>
              </ActionMenuContent>
            </ActionMenuRoot>
          ) : null}
          {headerAction ??
            (!allowLayoutSwitch ? (
              <span className={cn("text-xs text-foreground-muted")}>
                {`${deliverables.length} defined`}
              </span>
            ) : null)}
        </div>
      </div>

      {deliverables.length === 0 ? (
        <p
          className={cn(
            "mt-1 max-w-2xl text-sm font-light text-foreground-muted",
          )}
        >
          No deliverables have been defined for this service yet. Deliverables
          set out exactly what the provider must hand over and how it will be
          accepted.
        </p>
      ) : (
        <div
          className={
            layout === "table" ? "mt-3" : "mt-3 grid gap-3 md:grid-cols-2"
          }
        >
          {layout === "table" ? (
            <RecordTable
              className="min-w-[850px] table-fixed"
              containerClassName="rounded-lg border-border bg-surface"
            >
              <caption className="sr-only">
                Expected deliverables for this package
              </caption>
              <RecordTableHeader className="bg-surface-subtle">
                <tr>
                  <RecordTableHeading className="w-[38%] px-5" scope="col">
                    Deliverable
                  </RecordTableHeading>
                  <RecordTableHeading className="w-[20%] px-5" scope="col">
                    Owner
                  </RecordTableHeading>
                  <RecordTableHeading className="w-[16%] px-5" scope="col">
                    Due date
                  </RecordTableHeading>
                  <RecordTableHeading className="w-[14%] px-5" scope="col">
                    Status
                  </RecordTableHeading>
                  <RecordTableHeading className="w-[12%] px-5" scope="col">
                    <span className="sr-only">Actions</span>
                  </RecordTableHeading>
                </tr>
              </RecordTableHeader>
              <tbody>{items}</tbody>
            </RecordTable>
          ) : (
            items
          )}
        </div>
      )}
    </section>
  );
}
