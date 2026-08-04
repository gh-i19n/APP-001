"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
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
  readonly archived?: boolean;
}

/** Converts package health into the shared semantic status variants. */
function healthVariant(
  health: DeliveryPackage["health"],
): "success" | "warning" | "danger" {
  if (health === "BLOCKED") return "danger";
  if (health === "AT_RISK") return "warning";
  return "success";
}

/** Resolves the accountable planner without leaking assignment identifiers into the UI. */
function accountableOwner(
  deliveryPackage: DeliveryPackage,
  teamMembers: readonly EventTeamMemberResponse[],
): string {
  const assignment = deliveryPackage.assignments.find(
    (item) => item.role === "ACCOUNTABLE",
  );
  return (
    teamMembers.find((member) => member.id === assignment?.teamMemberId)
      ?.name ?? "Owner needed"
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
      className="mt-5 divide-y divide-border rounded-xl bg-surface shadow-xs"
    >
      {[0, 1, 2].map((row) => (
        <div
          className="grid gap-4 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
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
  archived = false,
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

  if (packages.length === 0 && !archived) {
    return (
      <Empty className="mt-5 min-h-72 bg-surface shadow-xs">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="Briefcase" size={20} />
          </EmptyMedia>
          <EmptyTitle>Build the first delivery package</EmptyTitle>
          <EmptyDescription>
            Start with one approved outcome. Give it an owner, a commercial
            allowance, provider needs, and the evidence required for approval.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <MainButton
            isDisabled={!canCreate}
            onClick={onCreate}
            variant="primary"
          >
            Choose a starting point
          </MainButton>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="mt-5 divide-y divide-border rounded-xl bg-surface shadow-xs">
      {packages.map((deliveryPackage) => {
        const packageHref = eventId
          ? `/events/${eventId}/coordination/packages/${deliveryPackage.id}`
          : undefined;
        return (
          <article
            className="grid gap-5 px-5 py-5 transition-colors hover:bg-surface-subtle lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-center lg:px-6"
            key={deliveryPackage.id}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-foreground-muted">
                  {deliveryPackage.packageCode}
                </span>
                <Badge variant={healthVariant(deliveryPackage.health)}>
                  {archived
                    ? "Archived"
                    : PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                </Badge>
              </div>
              <h3 className="m-0 mt-2 text-base font-semibold tracking-tight text-foreground">
                {deliveryPackage.name}
              </h3>
              <p className="m-0 mt-1 line-clamp-2 text-sm leading-relaxed text-foreground-muted">
                {deliveryPackage.outcome}
              </p>
            </div>
            <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-4 lg:grid-cols-2">
              <div>
                <dt className="text-foreground-muted">Owner</dt>
                <dd className="m-0 mt-1 font-medium text-foreground">
                  {accountableOwner(deliveryPackage, teamMembers)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-muted">Delivery</dt>
                <dd className="m-0 mt-1 font-medium text-foreground">
                  {DELIVERY_STRATEGY_LABELS[deliveryPackage.deliveryStrategy]}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-muted">Planned</dt>
                <dd className="m-0 mt-1 font-medium text-foreground">
                  {allocatedAmount(deliveryPackage).toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-muted">Plan evidence</dt>
                <dd className="m-0 mt-1 font-medium text-foreground">
                  {deliveryPackage.tasks.length} tasks ·{" "}
                  {deliveryPackage.deliverables.length} outputs ·{" "}
                  {deliveryPackage.serviceEngagements.length} services
                </dd>
              </div>
            </dl>
            <MainButton
              href={packageHref}
              icon={<Icon name="ArrowRight" size={14} />}
              isDisabled={!packageHref}
              isRightIconVisible
              size="sm"
              variant="outline"
            >
              Open workspace
            </MainButton>
          </article>
        );
      })}
    </div>
  );
}
