"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type {
  EventTeamMemberResponse,
  PlanningReadinessCheck,
} from "../../types/corporate-planning";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import {
  PACKAGE_HEALTH_LABELS,
  PACKAGE_STATUS_LABELS,
} from "./planner-language";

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
  readonly readinessChecks?: readonly PlanningReadinessCheck[];
  readonly coordinationComplete?: boolean;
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
  statusLabel: string,
  archived: boolean,
  finished: boolean,
  coordinationComplete: boolean,
): "secondary" | "info" | "warning" | "success" {
  if (archived || finished) return "secondary";
  if (coordinationComplete) return "info";
  if (
    statusLabel === "Changes requested" ||
    statusLabel === "Awaiting submission" ||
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
function PackageBoardSkeleton() {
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
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="mt-auto h-9 w-36" />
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
  readinessChecks = [],
  coordinationComplete = false,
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

  if (isLoading) return <PackageBoardSkeleton />;

  if (packages.length === 0 && !archived && !finished) {
    return (
      <EmptyState
        className="mt-5 min-h-72 bg-surface border border-border"
        icon={<Icon name="Briefcase" size={20} />}
        title="Build the first delivery package"
        description={
          emptyDescription ??
          (canCreate
            ? "Start with one approved outcome. Give it an owner, a commercial allowance, provider needs, and the evidence required for approval."
            : "There are no delivery packages to review yet. The Lead Planner or coordination authority must create the first package.")
        }
        actions={
          canCreate ? (
            <MainButton onClick={onCreate} variant="primary">
              Choose a starting point
            </MainButton>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
      {packages.map((deliveryPackage) => {
        const nextAction = coordinationComplete
          ? undefined
          : readinessChecks.find(
              (check) =>
                !check.complete &&
                check.references.some(
                  (reference) =>
                    reference.type === "DELIVERY_PACKAGE" &&
                    reference.id === deliveryPackage.id,
                ),
            );
        const packageHref = eventId
          ? `/events/${eventId}/coordination/packages/${deliveryPackage.id}`
          : undefined;
        const readinessTab = nextAction?.route
          ? new URLSearchParams(
              nextAction.route.split("?")[1]?.split("#")[0] ?? "",
            ).get("tab")
          : null;
        const workspaceHref =
          packageHref &&
          readinessTab &&
          PACKAGE_WORKSPACE_TABS.has(readinessTab)
            ? `${packageHref}?tab=${encodeURIComponent(readinessTab)}`
            : packageHref;
        const statusLabel = archived
          ? "Archived"
          : finished
            ? "Finished"
            : coordinationComplete
              ? "In Control"
              : deliveryPackage.lifecycleStatus === "DRAFT" &&
                  deliveryPackage.reviewFeedback
                ? "Changes requested"
                : deliveryPackage.lifecycleStatus === "DRAFT" &&
                    nextAction?.code === "PACKAGE_PLANS_CONFIRMED"
                  ? "Awaiting submission"
                  : PACKAGE_STATUS_LABELS[deliveryPackage.lifecycleStatus];
        const statusVariant = packageStatusVariant(
          deliveryPackage,
          statusLabel,
          archived,
          finished,
          coordinationComplete,
        );
        return (
          <article
            className={
              archived
                ? "flex h-full min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface-subtle p-4 sm:p-5"
                : "flex h-full min-w-0 flex-col gap-4 rounded-lg border border-border bg-surface p-4 transition-colors hover:bg-surface-hover sm:p-5"
            }
            key={deliveryPackage.id}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h3 className="m-0 text-base font-semibold tracking-tight text-foreground">
                  {deliveryPackage.name}
                </h3>
                {!archived &&
                !finished &&
                deliveryPackage.health !== "ON_TRACK" ? (
                  <Badge variant={healthVariant(deliveryPackage.health)}>
                    Delivery: {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                  </Badge>
                ) : null}
              </div>
              <p className="m-0 mt-1 max-w-[72ch] text-sm leading-relaxed text-foreground-muted">
                {deliveryPackage.outcome}
              </p>
              <dl className="m-0 mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] leading-5">
                <div className="flex gap-1.5">
                  <dt className="text-foreground-muted">Lead</dt>
                  <dd className="m-0 font-medium text-foreground">
                    {accountableOwner(deliveryPackage, teamMembers)}
                  </dd>
                </div>
                {!archived && deliveryPackage.allocations.length > 0 ? (
                  <div className="flex gap-1.5">
                    <dt className="text-foreground-muted">Budget</dt>
                    <dd className="m-0 font-medium text-foreground">
                      {formatCurrency(
                        allocatedAmount(deliveryPackage),
                        currency,
                      )}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>
            <div className="mt-auto flex items-center justify-between gap-3 pt-1">
              <Badge variant={statusVariant}>{statusLabel}</Badge>
              <MainButton
                href={workspaceHref}
                icon={<Icon name="ArrowRight" size={14} />}
                isDisabled={!workspaceHref}
                isRightIconVisible
                size="sm"
                variant="primaryOutline"
              >
                Open package
              </MainButton>
            </div>
          </article>
        );
      })}
    </div>
  );
}
