"use client";

import {
  PACKAGE_HEALTH_LABELS,
  PACKAGE_STATUS_LABELS,
} from "@/features/delivery-packages/utilities/planner-language";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import type { EventTeamMemberResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { DeliveryPackageIllustration } from "@eventorch/ui/illustrations/delivery-package-illustration";
import { UserAvatarProfile } from "@eventorch/ui/components/user-avatar-profile";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const PACKAGE_WORKSPACE_TABS = new Set([
  "overview",
  "budget",
  "delivery",
  "outputs",
  "decisions",
]);

interface DeliveryPackageBoardProps {
  readonly eventId?: string;
  readonly initialPackageId?: string | null;
  readonly packages: readonly DeliveryPackage[];
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly isLoading: boolean;
  readonly onCreate: () => void;
  readonly onPackageRemoved?: (
    action: "deleted" | "cancelled",
    packageName: string,
  ) => void;
  readonly canCreate?: boolean;
  readonly emptyDescription?: string;
  readonly archived?: boolean;
  readonly finished?: boolean;
  readonly currency?: string;
  readonly coordinationComplete?: boolean;
  readonly layout?: "cards" | "table";
}

/** Converts package health into the shared semantic status variants. */
function healthVariant(
  health: DeliveryPackage["health"],
): "warning" | "danger" {
  if (health === "BLOCKED") return "danger";
  return "warning";
}

/** Gives package lifecycle labels their semantic badge color. */
function packageStatusVariant(
  deliveryPackage: DeliveryPackage,
  archived: boolean,
  finished: boolean,
  coordinationComplete: boolean,
): "secondary" | "info" | "warning" | "success" {
  if (archived || finished) return "secondary";
  if (
    deliveryPackage.lifecycleStatus === "READY" &&
    deliveryPackage.submissionReadiness?.readyToSubmit === false
  ) {
    return "warning";
  }
  if (coordinationComplete) return "info";
  if (
    (deliveryPackage.lifecycleStatus === "DRAFT" &&
      Boolean(deliveryPackage.reviewFeedback)) ||
    (deliveryPackage.lifecycleStatus === "DRAFT" &&
      deliveryPackage.submissionReadiness?.readyToSubmit) ||
    deliveryPackage.lifecycleStatus === "PLANNED"
  ) {
    return "warning";
  }
  if (
    deliveryPackage.lifecycleStatus === "READY" ||
    deliveryPackage.lifecycleStatus === "DELIVERED" ||
    deliveryPackage.lifecycleStatus === "ACCEPTED"
  ) {
    return "success";
  }
  return "info";
}

/** Resolves the accountable planner from the package's operating team. */
function accountableOwner(
  deliveryPackage: DeliveryPackage,
  teamMembers: readonly EventTeamMemberResponse[],
): string {
  const accountable = deliveryPackage.packageTeam.find(
    (item) => item.role === "ACCOUNTABLE",
  );
  return (
    teamMembers.find((member) => member.id === accountable?.teamMemberId)
      ?.name ?? "Not assigned"
  );
}

/** Calculates the latest controlled allocation represented by the package. */
function allocatedAmount(deliveryPackage: DeliveryPackage): number {
  return deliveryPackage.allocations.reduce(
    (total, allocation) => total + allocation.amount,
    0,
  );
}

/** Keeps the package portfolio stable while Coordination data is loading. */
function PackageBoardSkeleton({
  layout,
}: {
  readonly layout: "cards" | "table";
}) {
  if (layout === "table") {
    return (
      <div
        aria-label="Loading delivery packages"
        className="mt-5 grid gap-4 rounded-lg border border-border bg-surface p-4"
      >
        {[0, 1, 2, 3].map((row) => (
          <div
            className="flex items-center justify-between gap-5 py-2"
            key={row}
          >
            <LoadingSkeleton className="h-5 w-2/5" />
            <LoadingSkeleton className="h-5 w-1/5" />
            <LoadingSkeleton className="h-5 w-1/6" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div
      aria-label="Loading delivery packages"
      className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {[0, 1, 2, 3].map((row) => (
        <div
          className="flex min-h-40 flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:p-5"
          key={row}
        >
          <div className="min-w-0 flex-1 space-y-3">
            <LoadingSkeleton className="h-5 w-2/5" />
            <LoadingSkeleton className="h-4 w-4/5" />
            <LoadingSkeleton className="h-4 w-1/2" />
          </div>
          <LoadingSkeleton className="mt-auto h-9 w-36" />
        </div>
      ))}
    </div>
  );
}

/**
 * Presents delivery packages as a portfolio list. Master Plan stays the
 * coordination control surface; detailed execution opens in the persistent
 * package workspace rather than an oversized modal.
 */
export function DeliveryPackageBoard({
  eventId,
  initialPackageId,
  packages,
  teamMembers,
  isLoading,
  onCreate,
  canCreate = true,
  emptyDescription,
  archived = false,
  finished = false,
  currency = "GBP",
  coordinationComplete = false,
  layout = "table",
}: DeliveryPackageBoardProps) {
  const router = useRouter();

  /** Preserves older package query links by forwarding them to the canonical workspace route. */
  useEffect(() => {
    if (
      eventId &&
      initialPackageId &&
      packages.some((item) => item.id === initialPackageId)
    ) {
      router.replace(
        `/events/${eventId}/coordination/packages/${initialPackageId}`,
      );
    }
  }, [eventId, initialPackageId, packages, router]);

  if (isLoading) return <PackageBoardSkeleton layout={layout} />;

  if (packages.length === 0 && !archived && !finished) {
    return (
      <EmptyState
        className="mt-5 min-h-72 bg-surface border border-border"
        illustration={<DeliveryPackageIllustration />}
        title="Build the first delivery package"
        description={
          emptyDescription ??
          (canCreate
            ? "Start with one approved outcome. Give it an owner, a commercial allowance, provider needs, and the evidence required for approval."
            : "There are no delivery packages to review yet. The Lead Planner or coordination authority must create the first package.")
        }
        actions={
          canCreate ? (
            <ActionButton type="button" onClick={onCreate} variant="primary">
              Choose a starting point
            </ActionButton>
          ) : undefined
        }
      />
    );
  }

  const packageRows = packages.map((deliveryPackage) => {
    const nextSubmissionCheck =
      deliveryPackage.submissionReadiness?.checks.find(
        (check) => !check.complete,
      );
    const packageHref = eventId
      ? `/events/${eventId}/coordination/packages/${deliveryPackage.id}`
      : undefined;
    const readinessTab =
      deliveryPackage.lifecycleStatus === "DRAFT"
        ? nextSubmissionCheck?.tab
        : undefined;
    const workspaceHref =
      packageHref && readinessTab && PACKAGE_WORKSPACE_TABS.has(readinessTab)
        ? `${packageHref}?tab=${encodeURIComponent(readinessTab)}`
        : packageHref;
    const statusLabel = archived
      ? "Archived"
      : finished
        ? "Finished"
        : deliveryPackage.lifecycleStatus === "READY" &&
            deliveryPackage.submissionReadiness?.readyToSubmit === false
          ? "Review required"
          : coordinationComplete
            ? "In Control"
            : deliveryPackage.lifecycleStatus === "DRAFT" &&
                deliveryPackage.reviewFeedback
              ? "Changes requested"
              : deliveryPackage.lifecycleStatus === "DRAFT" &&
                  deliveryPackage.submissionReadiness?.readyToSubmit
                ? "Ready to submit"
                : PACKAGE_STATUS_LABELS[deliveryPackage.lifecycleStatus];
    return {
      deliveryPackage,
      workspaceHref,
      statusLabel,
      statusVariant: packageStatusVariant(
        deliveryPackage,
        archived,
        finished,
        coordinationComplete,
      ),
    };
  });

  if (layout === "table") {
    return (
      <div className="mt-5">
        <p className="m-0 mb-2 text-xs text-foreground-muted xl:hidden">
          Scroll sideways to see every table column.
        </p>
        <RecordTable
          className="min-w-200 table-fixed"
          containerClassName="rounded-lg border-border bg-surface"
        >
          <caption className="sr-only">
            {archived
              ? "Archived delivery packages"
              : finished
                ? "Finished delivery packages"
                : "Active delivery packages"}
          </caption>
          <RecordTableHeader className="bg-surface-subtle text-foreground-muted">
            <tr>
              <RecordTableHeading className="h-12 w-[42%] px-6" scope="col">
                Package
              </RecordTableHeading>
              <RecordTableHeading className="h-12 w-[20%] px-6" scope="col">
                {archived || finished || coordinationComplete
                  ? "Package status"
                  : "Plan status"}
              </RecordTableHeading>
              <RecordTableHeading className="h-12 w-[18%] px-6" scope="col">
                Planned
              </RecordTableHeading>
              <RecordTableHeading className="h-12 w-[20%] px-6" scope="col">
                Package lead
              </RecordTableHeading>
            </tr>
          </RecordTableHeader>
          <tbody>
            {packageRows.map(
              ({
                deliveryPackage,
                workspaceHref,
                statusLabel,
                statusVariant,
              }) => (
                <tr
                  aria-disabled={!workspaceHref}
                  aria-label={`Open ${deliveryPackage.name} package`}
                  className="cursor-pointer transition-colors hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-disabled:cursor-not-allowed"
                  key={deliveryPackage.id}
                  onClick={() => {
                    if (workspaceHref) router.push(workspaceHref);
                  }}
                  onKeyDown={(event) => {
                    if (
                      workspaceHref &&
                      (event.key === "Enter" || event.key === " ")
                    ) {
                      event.preventDefault();
                      router.push(workspaceHref);
                    }
                  }}
                  tabIndex={workspaceHref ? 0 : -1}
                >
                  <RecordTableCell className="px-6 py-5" role="rowheader">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="truncate text-sm font-semibold text-foreground"
                        title={deliveryPackage.name}
                      >
                        {deliveryPackage.name}
                      </span>
                      {!archived &&
                      !finished &&
                      deliveryPackage.health !== "ON_TRACK" ? (
                        <StatusPill
                          variant={healthVariant(deliveryPackage.health)}
                        >
                          Delivery:{" "}
                          {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                        </StatusPill>
                      ) : null}
                    </div>
                    <p
                      className="m-0 mt-2 truncate text-sm leading-5 text-foreground-muted"
                      title={deliveryPackage.outcome}
                    >
                      {deliveryPackage.outcome}
                    </p>
                  </RecordTableCell>
                  <RecordTableCell className="px-6 py-5">
                    <StatusPill variant={statusVariant}>
                      {statusLabel}
                    </StatusPill>
                  </RecordTableCell>
                  <RecordTableCell className="px-6 py-5 tabular-nums">
                    {!archived && deliveryPackage.allocations.length > 0
                      ? formatCurrency(
                          allocatedAmount(deliveryPackage),
                          currency,
                        )
                      : "—"}
                  </RecordTableCell>
                  <RecordTableCell
                    className={cn("px-6 py-5")}
                    title={accountableOwner(deliveryPackage, teamMembers)}
                  >
                    {accountableOwner(deliveryPackage, teamMembers) ===
                    "Not assigned" ? (
                      "Not assigned"
                    ) : (
                      <UserAvatarProfile
                        name={accountableOwner(deliveryPackage, teamMembers)}
                        size="sm"
                      />
                    )}
                  </RecordTableCell>
                </tr>
              ),
            )}
          </tbody>
        </RecordTable>
      </div>
    );
  }

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
      {packageRows.map(
        ({ deliveryPackage, workspaceHref, statusLabel, statusVariant }) => {
          return (
            <article
              className={
                archived
                  ? "flex h-full min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface-subtle p-4"
                  : "flex h-full min-w-0 flex-col gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:bg-surface-hover"
              }
              key={deliveryPackage.id}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="m-0 min-w-0 flex-1 text-sm font-semibold tracking-tight text-foreground">
                    {deliveryPackage.name}
                  </h3>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {!archived &&
                    !finished &&
                    deliveryPackage.health !== "ON_TRACK" ? (
                      <StatusPill
                        variant={healthVariant(deliveryPackage.health)}
                      >
                        Delivery:{" "}
                        {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                      </StatusPill>
                    ) : null}
                    <StatusPill variant={statusVariant}>
                      {statusLabel}
                    </StatusPill>
                  </div>
                </div>
                <p className="m-0 mt-3 max-w-prose line-clamp-2 text-sm leading-relaxed text-foreground-muted">
                  {deliveryPackage.outcome}
                </p>
                <dl className="m-0 mt-3 grid grid-cols-2 gap-x-5 gap-y-2 text-sm leading-5">
                  <div className="flex min-w-0 flex-col">
                    <dt className="text-xs text-foreground-muted">
                      Package lead
                    </dt>
                    <dd className="m-0 truncate font-medium text-foreground">
                      {accountableOwner(deliveryPackage, teamMembers)}
                    </dd>
                  </div>
                  {!archived && deliveryPackage.allocations.length > 0 ? (
                    <div className="flex min-w-0 flex-col">
                      <dt className="text-xs text-foreground-muted">Planned</dt>
                      <dd className="m-0 truncate font-medium text-foreground">
                        {formatCurrency(
                          allocatedAmount(deliveryPackage),
                          currency,
                        )}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
              <div className="mt-auto flex items-center justify-start gap-3 pt-1">
                <ActionButton
                  type="button"
                  href={workspaceHref}
                  icon={<Icon name="ArrowRight" size={14} />}
                  isDisabled={!workspaceHref}
                  isRightIconVisible
                  size="sm"
                  variant="primaryOutline"
                >
                  Open package
                </ActionButton>
              </div>
            </article>
          );
        },
      )}
    </div>
  );
}
