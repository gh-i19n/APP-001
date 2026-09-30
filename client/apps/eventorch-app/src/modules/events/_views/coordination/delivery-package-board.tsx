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
  DELIVERY_STRATEGY_LABELS,
  PACKAGE_HEALTH_LABELS,
} from "./planner-language";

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
): "success" | "warning" | "danger" {
  if (health === "BLOCKED") return "danger";
  if (health === "AT_RISK") return "warning";
  return "success";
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
      ?.name ?? "Package Lead needed"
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
      className="mt-5 flex flex-col gap-3"
    >
      {[0, 1, 2].map((row) => (
        <div
          className="grid gap-4 rounded-lg border border-border bg-surface px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(0,1fr)_auto]"
          key={row}
        >
          <div className="space-y-3">
            <Skeleton className="h-5 w-2/5" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <Skeleton className="h-9 w-28" />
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
    <div className="mt-5 flex flex-col gap-3">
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
        return (
          <article
            className={
              archived
                ? "grid gap-4 rounded-lg border border-border bg-surface-subtle px-4 py-4 sm:px-5 sm:py-5 lg:grid-cols-[minmax(17rem,1.1fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-6"
                : "grid gap-4 rounded-lg border border-border bg-surface px-4 py-4 transition-colors hover:bg-surface-hover sm:px-5 sm:py-5 lg:grid-cols-[minmax(17rem,1.1fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-6"
            }
            key={deliveryPackage.id}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[13px] font-medium text-foreground-muted">
                  {deliveryPackage.packageCode}
                </span>
                {archived || finished || coordinationComplete ? (
                  <Badge variant="secondary">
                    {archived
                      ? "Archived"
                      : finished
                        ? "Finished"
                        : "In Control"}
                  </Badge>
                ) : null}
                {!archived &&
                !finished &&
                !coordinationComplete &&
                nextAction ? (
                  <Badge variant="outline">Planning incomplete</Badge>
                ) : null}
                {!archived && !finished ? (
                  <Badge variant={healthVariant(deliveryPackage.health)}>
                    Health: {PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                  </Badge>
                ) : null}
              </div>
              <h3 className="m-0 mt-2 text-base font-semibold tracking-tight text-foreground">
                {deliveryPackage.name}
              </h3>
              <p className="m-0 mt-1 line-clamp-2 text-sm leading-relaxed text-foreground-muted">
                {deliveryPackage.outcome}
              </p>
            </div>
            <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-4 text-sm sm:grid-cols-4 lg:grid-cols-2">
              <div>
                <dt className="text-[13px] leading-5 text-foreground-muted">
                  Package lead
                </dt>
                <dd className="m-0 mt-0.5 font-medium text-foreground">
                  {accountableOwner(deliveryPackage, teamMembers)}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] leading-5 text-foreground-muted">
                  Delivery approach
                </dt>
                <dd className="m-0 mt-0.5 font-medium text-foreground">
                  {DELIVERY_STRATEGY_LABELS[deliveryPackage.deliveryStrategy]}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] leading-5 text-foreground-muted">
                  Allocated budget
                </dt>
                <dd className="m-0 mt-0.5 font-medium text-foreground">
                  {formatCurrency(allocatedAmount(deliveryPackage), currency)}
                </dd>
              </div>
              <div>
                <dt className="text-[13px] leading-5 text-foreground-muted">
                  Plan contents
                </dt>
                <dd className="m-0 mt-0.5 font-medium text-foreground">
                  {deliveryPackage.tasks.length} tasks,{" "}
                  {deliveryPackage.deliverables.length} outputs,{" "}
                  {deliveryPackage.serviceEngagements.length} services
                </dd>
              </div>
            </dl>
            <div className="min-w-0 sm:min-w-44 lg:text-right">
              <MainButton
                href={packageHref}
                icon={<Icon name="ArrowRight" size={14} />}
                isDisabled={!packageHref}
                isRightIconVisible
                size="sm"
                variant="primaryOutline"
              >
                Open workspace
              </MainButton>
            </div>
          </article>
        );
      })}
    </div>
  );
}
