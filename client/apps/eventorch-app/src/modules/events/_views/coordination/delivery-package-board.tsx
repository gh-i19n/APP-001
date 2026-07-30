"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useEffect, useState } from "react";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type { DeliveryPackage } from "../../types/coordination-commercial";
import { DeliveryPackageWorkspaceDialog } from "./delivery-package-workspace-dialog";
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

/** Converts package health into the shared badge variants. */
function healthVariant(
  health: DeliveryPackage["health"],
): "success" | "warning" | "danger" {
  if (health === "BLOCKED") return "danger";
  if (health === "AT_RISK") return "warning";
  return "success";
}

/**
 * Renders the event's real units of Coordination, with money, people,
 * provider work, actions, and outputs visible on the same card.
 */
export function DeliveryPackageBoard({
  eventId,
  initialPackageId,
  packages,
  teamMembers,
  isLoading,
  onCreate,
  onPackageRemoved,
  canCreate = true,
  archived = false,
}: DeliveryPackageBoardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = packages.find((item) => item.id === selectedId) ?? null;

  /** Opens the package requested by a My Work deep link once data is loaded. */
  useEffect(() => {
    if (
      initialPackageId &&
      packages.some(
        (deliveryPackage) => deliveryPackage.id === initialPackageId,
      )
    ) {
      setSelectedId(initialPackageId);
    }
  }, [initialPackageId, packages]);

  if (!isLoading && packages.length === 0 && !archived) {
    return (
      <Empty className="mt-6 border border-rule-2 bg-eo-card">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon name="Briefcase" size={20} />
          </EmptyMedia>
          <EmptyTitle>No delivery packages yet</EmptyTitle>
          <EmptyDescription>
            Start with an outcome from the approved Concept. Choose how it will
            be delivered, who owns it, and how its cost will be treated.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <MainButton isDisabled={!canCreate} onClick={onCreate}>
            Create the first package
          </MainButton>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <>
      <div className={archived ? "mt-4 grid gap-3 lg:grid-cols-2" : "mt-6 grid gap-4 lg:grid-cols-2"}>
        {packages.map((deliveryPackage) => {
          const owner = deliveryPackage.assignments.find(
            (assignment) => assignment.role === "ACCOUNTABLE",
          );
          const ownerName = teamMembers.find(
            (member) => member.id === owner?.teamMemberId,
          )?.name;
          const allocated = deliveryPackage.allocations.reduce(
            (total, allocation) => total + allocation.amount,
            0,
          );
          return (
            <Card
              className="border border-rule-2 bg-eo-card py-0"
              key={deliveryPackage.id}
            >
              <CardHeader className="border-b border-rule px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-4">
                      {deliveryPackage.packageCode}
                    </p>
                    <CardTitle className="mt-1 font-serif text-lg text-ink">
                      {deliveryPackage.name}
                    </CardTitle>
                  </div>
                  <Badge variant={healthVariant(deliveryPackage.health)}>
                    {archived
                      ? "Archived"
                      : PACKAGE_HEALTH_LABELS[deliveryPackage.health]}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 px-4 py-4">
                <p className="line-clamp-2 text-sm leading-relaxed text-ink-4">
                  {deliveryPackage.outcome}
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-ink-4">Owner</p>
                    <p className="mt-1 font-medium text-ink">
                      {ownerName ?? "Unassigned"}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-4">Delivery</p>
                    <p className="mt-1 font-medium text-ink">
                      {DELIVERY_STRATEGY_LABELS[
                        deliveryPackage.deliveryStrategy
                      ]}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-4">Planned budget</p>
                    <p className="mt-1 font-medium text-ink">
                      {allocated.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-4">Progress evidence</p>
                    <p className="mt-1 font-medium text-ink">
                      {deliveryPackage.tasks.length} tasks ·{" "}
                      {deliveryPackage.deliverables.length} outputs
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-rule pt-3">
                  <span className="text-xs text-ink-4">
                    {deliveryPackage.serviceEngagements.length} provider
                    service
                    {deliveryPackage.serviceEngagements.length === 1 ? "" : "s"}
                  </span>
                  <MainButton
                    icon={<Icon name="ArrowRight" size={12} />}
                    isRightIconVisible
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedId(deliveryPackage.id)}
                  >
                    Open package
                  </MainButton>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {eventId && selected ? (
        <DeliveryPackageWorkspaceDialog
          eventId={eventId}
          open
          deliveryPackage={selected}
          teamMembers={teamMembers}
          onPackageRemoved={onPackageRemoved}
          onOpenChange={(next) => {
            if (!next) setSelectedId(null);
          }}
        />
      ) : null}
    </>
  );
}
