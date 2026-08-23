"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { MainButton } from "@eventorch/ui/lib/button";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import type { ReactNode } from "react";
import type {
  PackageDeliverable,
  PackageDeliverableStatus,
} from "../../../types/coordination-commercial";
import {
  DELIVERABLE_ACCEPTANCE_METHOD_LABELS,
  DELIVERABLE_STATUS_LABELS,
  DELIVERABLE_TIMING_LABELS,
  plannerLabel,
} from "../planner-language";
import type { PackageMemberOption } from "../package-team-options";

/** Turns an ISO date into a short human month/day/year, or null if absent. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

/**
 * Renders the human-friendly countdown to a submitted deliverable's automatic
 * acceptance. Returns null when there is nothing to count down to (not
 * submitted, or deemed-acceptance is off). "Today"/"tomorrow" read more
 * naturally than "in 0 days"; a past deadline reads as imminent because the
 * daily sweep has not run yet.
 */
function deemedCountdown(iso: string | null): string | null {
  if (!iso) return null;
  const deadline = new Date(iso);
  if (Number.isNaN(deadline.getTime())) return null;
  const msPerDay = 1000 * 60 * 60 * 24;
  const days = Math.ceil((deadline.getTime() - Date.now()) / msPerDay);
  if (days <= 0) return "Auto-accepts today";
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
   * page. A row with no engagement always reads "Package-level output".
   */
  readonly engagementNameById?: ReadonlyMap<string, string>;
  /** Optional action rendered in the section header, e.g. "Add deliverable". */
  readonly headerAction?: ReactNode;
  /**
   * Can the viewer record delivery work (mark a provider's output submitted)?
   * Backed by MANAGE_ASSIGNED_DELIVERY.
   */
  readonly canManageDelivery: boolean;
  /**
   * Can the viewer make acceptance decisions (accept / request changes /
   * waive)? Backed by ACCEPT_PACKAGE_OUTPUT.
   */
  readonly canAcceptOutputs: boolean;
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
  /** Signs the output off against its acceptance criteria. */
  readonly onAccept: (deliverable: PackageDeliverable) => void;
  /** Opens the reason-capturing "request changes" flow (owned by the caller). */
  readonly onRequestChanges: (deliverable: PackageDeliverable) => void;
  /** Opens the reason-capturing "waive" flow (owned by the caller). */
  readonly onWaive: (deliverable: PackageDeliverable) => void;
  /** True while any deliverable mutation is in flight, to disable the row's actions. */
  readonly pending: boolean;
}

/**
 * The "what this service must produce" list, now actionable (Slice 2). Each
 * deliverable shows its name, current review state, timing profile, the
 * acceptance criteria that define "done", and — the headline of the slice — its
 * automatic-acceptance countdown when it is submitted. Below that sit the state
 * machine's actions, each gated on the right authority: recording a submission
 * is delivery work; accepting / requesting changes / waiving are acceptance
 * decisions.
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
  ownerOptions = [],
  ownerNameById,
  onAssignOwner,
  onSubmit,
  onAccept,
  onRequestChanges,
  onWaive,
  pending,
}: ServiceDeliverablesPanelProps) {
  return (
    <section>
      <div className={cn("flex items-center justify-between gap-3")}>
        <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
          {heading}
        </h3>
        {headerAction ?? (
          <span className={cn("text-xs text-foreground-muted")}>
            {`${deliverables.length} defined`}
          </span>
        )}
      </div>

      {deliverables.length === 0 ? (
        <p
          className={cn(
            "mt-2 max-w-2xl text-sm font-light text-foreground-muted",
          )}
        >
          No deliverables have been defined for this service yet. Deliverables
          set out exactly what the provider must hand over and how it will be
          accepted.
        </p>
      ) : (
        <div className={cn("mt-3 space-y-2.5")}>
          {deliverables.map((deliverable) => {
            const due = formatDate(deliverable.dueDate);
            const accepted = formatDate(deliverable.acceptedAt);
            const countdown =
              deliverable.status === "SUBMITTED"
                ? deemedCountdown(deliverable.deemedDeadline)
                : null;
            // Which state transitions the row offers, from the backend's guard:
            // submit from not-yet-submitted; accept/request-changes only once
            // submitted; waive from any non-terminal state.
            const isTerminal =
              deliverable.status === "ACCEPTED" ||
              deliverable.status === "WAIVED";
            const canSubmit =
              canManageDelivery &&
              (deliverable.status === "DEFINED" ||
                deliverable.status === "IN_PROGRESS" ||
                deliverable.status === "CHANGES_REQUIRED");
            const canDecide =
              canAcceptOutputs && deliverable.status === "SUBMITTED";
            const canWaive = canAcceptOutputs && !isTerminal;
            const showActions = canSubmit || canDecide || canWaive;

            return (
              <div
                className={cn("rounded-xl bg-surface-subtle p-4 border border-border")}
                key={deliverable.id}
              >
                <div className={cn("flex items-baseline justify-between gap-3")}>
                  <p
                    className={cn(
                      "m-0 min-w-0 text-sm font-semibold text-foreground",
                    )}
                  >
                    {deliverable.name}
                  </p>
                  <span
                    className={cn(
                      "shrink-0 text-xs font-medium",
                      STATUS_TONE[deliverable.status] ?? "text-foreground-muted",
                    )}
                  >
                    {plannerLabel(DELIVERABLE_STATUS_LABELS, deliverable.status)}
                  </span>
                </div>

                {/*
                  Only shown in the package view (which spans several services):
                  names the service this output belongs to, or marks it as a
                  package-level output. The single-service Workspace omits the
                  map, since the owning service is already the whole page.
                */}
                {engagementNameById ? (
                  <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                    {deliverable.serviceEngagementId
                      ? `Service: ${
                          engagementNameById.get(
                            deliverable.serviceEngagementId,
                          ) ?? "Unknown service"
                        }`
                      : "Package-level output"}
                  </p>
                ) : null}

                <p className={cn("m-0 mt-1 text-xs text-foreground-muted")}>
                  {DELIVERABLE_TIMING_LABELS[deliverable.timingProfile]}
                  {deliverable.deemedAcceptanceEnabled
                    ? null
                    : " · Requires explicit sign-off"}
                </p>

                {deliverable.description ? (
                  <p
                    className={cn(
                      "m-0 mt-1.5 text-sm leading-relaxed text-foreground-muted",
                    )}
                  >
                    {deliverable.description}
                  </p>
                ) : null}

                <p
                  className={cn(
                    "m-0 mt-2 text-sm leading-relaxed text-foreground-muted",
                  )}
                >
                  <span className={cn("text-foreground")}>Accepted when: </span>
                  {deliverable.acceptanceCriteria}
                </p>

                {/*
                  The slice's headline: a submitted output visibly counts down to
                  its automatic acceptance, so a planner can intervene in time.
                  Shown as a primary-toned inline notice because it is the row's
                  most time-sensitive fact.
                */}
                {countdown ? (
                  <div className={cn("mt-2.5")}>
                    <InlineNotice tone="info" title={countdown}>
                      Left unreviewed, this output is accepted automatically on
                      its deadline. Accept it, request changes, or waive it to
                      decide it yourself.
                    </InlineNotice>
                  </div>
                ) : null}

                <p className={cn("m-0 mt-2 text-xs text-foreground-muted")}>
                  <NumericText>
                    {accepted
                      ? `Accepted ${accepted}`
                      : due
                        ? `Due ${due}`
                        : "No due date set"}
                  </NumericText>
                  {deliverable.status === "ACCEPTED" &&
                  deliverable.acceptanceMethod
                    ? ` · ${
                        DELIVERABLE_ACCEPTANCE_METHOD_LABELS[
                          deliverable.acceptanceMethod
                        ]
                      }`
                    : null}
                </p>

                <div className={cn("mt-2")}>
                  {canManageDelivery && !isTerminal && onAssignOwner ? (
                    <Select
                      disabled={pending}
                      value={deliverable.ownerPackageMemberId ?? undefined}
                      onValueChange={(value) => onAssignOwner(deliverable, value)}
                    >
                      <SelectTrigger className={cn("w-full text-xs")}>
                        <SelectValue placeholder="Choose output owner" />
                      </SelectTrigger>
                      <SelectContent>
                        {ownerOptions.map((owner) => (
                          <SelectItem
                            key={owner.packageMemberId}
                            value={owner.packageMemberId}
                          >
                            {owner.name} — {owner.responsibility}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className={cn("m-0 text-xs text-foreground-muted")}>
                      Owner:{' '}
                      {deliverable.ownerPackageMemberId
                        ? ownerNameById?.get(
                            deliverable.ownerPackageMemberId,
                          ) ?? "Former package member"
                        : "Not assigned"}
                    </p>
                  )}
                </div>

                {showActions ? (
                  <div className={cn("mt-3 flex flex-wrap gap-2")}>
                    {canSubmit ? (
                      <MainButton
                        size="sm"
                        variant="secondary"
                        isDisabled={pending}
                        onClick={() => onSubmit(deliverable)}
                      >
                        Mark submitted
                      </MainButton>
                    ) : null}
                    {canDecide ? (
                      <MainButton
                        size="sm"
                        variant="primary"
                        isDisabled={pending}
                        onClick={() => onAccept(deliverable)}
                      >
                        Accept output
                      </MainButton>
                    ) : null}
                    {canDecide ? (
                      <MainButton
                        size="sm"
                        variant="ghost"
                        isDisabled={pending}
                        onClick={() => onRequestChanges(deliverable)}
                      >
                        Request changes
                      </MainButton>
                    ) : null}
                    {canWaive ? (
                      <MainButton
                        size="sm"
                        variant="ghost"
                        isDisabled={pending}
                        onClick={() => onWaive(deliverable)}
                      >
                        Waive
                      </MainButton>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
