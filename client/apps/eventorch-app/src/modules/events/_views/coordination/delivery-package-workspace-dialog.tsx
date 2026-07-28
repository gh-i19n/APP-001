"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Separator } from "@eventorch/ui/components/separator";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import {
  useAssignDeliveryPackageMutation,
  useAcceptPackageDeliverableMutation,
  useSetDeliveryPackageHealthMutation,
  useTransitionPackageEngagementMutation,
  useTransitionDeliveryPackageMutation,
} from "../../hooks/use-corporate-plan";
import type { EventTeamMemberResponse } from "../../types/corporate-planning";
import type {
  DeliveryPackage,
  DeliveryPackageStatus,
  PackageHealth,
  ServiceEngagementStatus,
} from "../../types/coordination-commercial";
import {
  AddPackageRecordDialog,
  type PackageRecordKind,
} from "./add-package-record-dialog";

interface DeliveryPackageWorkspaceDialogProps {
  readonly eventId: string;
  readonly deliveryPackage: DeliveryPackage;
  readonly teamMembers: readonly EventTeamMemberResponse[];
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Returns the team member name used throughout the package workspace. */
function memberName(
  teamMembers: readonly EventTeamMemberResponse[],
  memberId: string | null | undefined,
): string {
  return (
    teamMembers.find((member) => member.id === memberId)?.name ?? "Unassigned"
  );
}

/** Returns the next valid provider state in the deliberately linear sourcing flow. */
function nextEngagementStatus(
  current: ServiceEngagementStatus,
): ServiceEngagementStatus | null {
  const sequence: readonly ServiceEngagementStatus[] = [
    "NEED_IDENTIFIED",
    "BRIEF_READY",
    "SOURCING",
    "QUOTES_RECEIVED",
    "RECOMMENDED",
    "AWARD_PENDING",
    "AWARDED",
    "CONTRACTED",
    "IN_DELIVERY",
    "DELIVERED",
    "ACCEPTED",
    "CLOSED",
  ];
  const index = sequence.indexOf(current);
  return index >= 0 && index < sequence.length - 1
    ? sequence[index + 1]!
    : null;
}

/**
 * Converges people, money, provider work, tasks, and accepted outputs around
 * one outcome so planners no longer jump between detached management lists.
 */
export function DeliveryPackageWorkspaceDialog({
  eventId,
  deliveryPackage,
  teamMembers,
  open,
  onOpenChange,
}: DeliveryPackageWorkspaceDialogProps) {
  const assign = useAssignDeliveryPackageMutation(eventId);
  const transition = useTransitionDeliveryPackageMutation(eventId);
  const setHealth = useSetDeliveryPackageHealthMutation(eventId);
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId);
  const acceptDeliverable = useAcceptPackageDeliverableMutation(eventId);
  const [recordKind, setRecordKind] = useState<PackageRecordKind | null>(null);
  const accountable = deliveryPackage.assignments.find(
    (item) => item.role === "ACCOUNTABLE",
  );
  const allocated = deliveryPackage.allocations.reduce(
    (total, item) => total + item.amount,
    0,
  );

  return (
    <>
      <AppDialog
        className="sm:max-w-4xl"
        open={open}
        title={`${deliveryPackage.packageCode} · ${deliveryPackage.name}`}
        onOpenChange={onOpenChange}
      >
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Outcome
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink">
                {deliveryPackage.outcome}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-ink-4">
                {deliveryPackage.scope}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                {deliveryPackage.deliveryStrategy.replaceAll("_", " ")}
              </Badge>
              <Badge
                variant={
                  deliveryPackage.health === "ON_TRACK"
                    ? "success"
                    : deliveryPackage.health === "AT_RISK"
                      ? "warning"
                      : "danger"
                }
              >
                {deliveryPackage.health.replaceAll("_", " ")}
              </Badge>
            </div>
          </div>

          <div className="grid gap-4 rounded-lg border border-rule bg-paper-2 p-4 sm:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs text-ink-4">Accountable owner</p>
              <Select
                value={accountable?.teamMemberId}
                onValueChange={(teamMemberId) =>
                  assign.mutate({
                    packageId: deliveryPackage.id,
                    teamMemberId,
                    role: "ACCOUNTABLE",
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Assign owner" />
                </SelectTrigger>
                <SelectContent>
                  {teamMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-ink-4">Lifecycle</p>
              <Select
                value={deliveryPackage.lifecycleStatus}
                onValueChange={(status) =>
                  transition.mutate({
                    packageId: deliveryPackage.id,
                    status: status as DeliveryPackageStatus,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "DRAFT",
                    "PLANNED",
                    "READY",
                    "ACTIVE",
                    "DELIVERED",
                    "ACCEPTED",
                    "CLOSED",
                    "CANCELLED",
                  ].map((status) => (
                    <SelectItem key={status} value={status}>
                      {status.replaceAll("_", " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-ink-4">Health</p>
              <Select
                value={deliveryPackage.health}
                onValueChange={(health) =>
                  setHealth.mutate({
                    packageId: deliveryPackage.id,
                    health: health as PackageHealth,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ON_TRACK">On track</SelectItem>
                  <SelectItem value="AT_RISK">At risk</SelectItem>
                  <SelectItem value="BLOCKED">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <section>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Commercial</h3>
                <p className="mt-1 text-xs text-ink-4">
                  {allocated.toLocaleString()} allocated ·{" "}
                  {deliveryPackage.budgetTreatment.replaceAll("_", " ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRecordKind("allocation")}
                >
                  <Icon name="Plus" size={12} />
                  Allocate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRecordKind("ledger")}
                >
                  <Icon name="Plus" size={12} />
                  Record cost
                </Button>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {deliveryPackage.allocations.map((item) => (
                <div
                  className="flex items-center justify-between rounded-md border border-rule px-3 py-2 text-sm"
                  key={item.id}
                >
                  <span className="text-ink">{item.label}</span>
                  <span className="font-medium text-ink">
                    {item.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <Separator />

          <section>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">
                  Provider engagements
                </h3>
                <p className="mt-1 text-xs text-ink-4">
                  External sourcing and provider delivery stay separate from
                  package lifecycle.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRecordKind("engagement")}
              >
                <Icon name="Plus" size={12} />
                Add provider work
              </Button>
            </div>
            <div className="mt-3 space-y-2">
              {deliveryPackage.serviceEngagements.map((item) => (
                <div
                  className="rounded-md border border-rule px-3 py-2"
                  key={item.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-ink">{item.name}</p>
                    <Badge variant="outline">
                      {item.lifecycleStatus.replaceAll("_", " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-ink-4">
                    {item.brief}
                  </p>
                  {nextEngagementStatus(item.lifecycleStatus) ? (
                    <Button
                      className="mt-2"
                      disabled={transitionEngagement.isPending}
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        transitionEngagement.mutate({
                          packageId: deliveryPackage.id,
                          engagementId: item.id,
                          status: nextEngagementStatus(item.lifecycleStatus)!,
                        })
                      }
                    >
                      Move to{" "}
                      {nextEngagementStatus(item.lifecycleStatus)!.replaceAll(
                        "_",
                        " ",
                      )}
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <Separator />

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink">Tasks</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRecordKind("task")}
                >
                  <Icon name="Plus" size={12} />
                  Add task
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {deliveryPackage.tasks.map((task) => (
                  <div
                    className="rounded-md border border-rule px-3 py-2"
                    key={task.id}
                  >
                    <p className="text-sm font-medium text-ink">{task.title}</p>
                    <p className="mt-1 text-xs text-ink-4">
                      {memberName(teamMembers, task.assignedTo)}
                      {task.dueDate
                        ? ` · due ${task.dueDate}`
                        : " · no due date"}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-ink">Deliverables</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRecordKind("deliverable")}
                >
                  <Icon name="Plus" size={12} />
                  Add deliverable
                </Button>
              </div>
              <div className="mt-3 space-y-2">
                {deliveryPackage.deliverables.map((deliverable) => (
                  <div
                    className="rounded-md border border-rule px-3 py-2"
                    key={deliverable.id}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-ink">
                        {deliverable.name}
                      </p>
                      <Badge variant="outline">{deliverable.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-4">
                      Acceptance: {deliverable.acceptanceCriteria}
                    </p>
                    {deliverable.status !== "ACCEPTED" ? (
                      <Button
                        className="mt-2"
                        disabled={acceptDeliverable.isPending}
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          acceptDeliverable.mutate({
                            packageId: deliveryPackage.id,
                            deliverableId: deliverable.id,
                          })
                        }
                      >
                        Accept output
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </AppDialog>

      <AddPackageRecordDialog
        eventId={eventId}
        kind={recordKind}
        packageId={deliveryPackage.id}
        allocations={deliveryPackage.allocations}
        engagements={deliveryPackage.serviceEngagements}
        teamMembers={teamMembers}
        onOpenChange={(next) => {
          if (!next) setRecordKind(null);
        }}
      />
    </>
  );
}
