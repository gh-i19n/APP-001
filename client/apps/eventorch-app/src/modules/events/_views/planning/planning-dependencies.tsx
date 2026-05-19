"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@eventorch/ui/components/dialog";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Switch } from "@eventorch/ui/components/switch";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Tooltip } from "@eventorch/ui/components/tooltip";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  usePlanningSnapshot,
  useAddPlanningDependencyMutation,
  useRemovePlanningDependencyMutation,
} from "../../hooks/use-planning-snapshot";
import {
  dependencyTypePhrase,
  blockingLabel,
  criticalLabel,
  lagLabel,
  relationshipOptions,
  plannerRelationshipToDependencyType,
} from "../../lib/dependency-labels";
import type { PlannerRelationship } from "../../lib/dependency-labels";
import type { DependencyType } from "../../types/orchestration";
import type {
  PlanningSnapshotServiceEdge,
  PlanningSnapshotServiceNode,
} from "../../types/planning-snapshot";

/* ------------------------------------------------------------------ */
/*  Add dependency dialog                                              */
/* ------------------------------------------------------------------ */

interface AddDependencyDialogProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly existingDependencies: readonly PlanningSnapshotServiceEdge[];
  readonly onConfirm: (data: {
    readonly upstreamServiceId: string;
    readonly downstreamServiceId: string;
    readonly dependencyType: DependencyType;
    readonly isBlocking: boolean;
    readonly lagDays: number;
    readonly critical: boolean;
    readonly reason: string;
  }) => void;
}

function AddDependencyDialog({
  open,
  onOpenChange,
  services,
  existingDependencies,
  onConfirm,
}: AddDependencyDialogProperties) {
  const [upstreamServiceId, setUpstreamServiceId] = useState("");
  const [downstreamServiceId, setDownstreamServiceId] = useState("");
  const [relationship, setRelationship] =
    useState<PlannerRelationship>("must-be-ready-before");
  const [lagDays, setLagDays] = useState(0);
  const [isBlocking, setIsBlocking] = useState(true);
  const [isCritical, setIsCritical] = useState(false);
  const [reason, setReason] = useState("");

  const serviceOptions = useMemo(
    () =>
      services.map((service) => ({
        value: service.id,
        label: service.label,
      })),
    [services],
  );

  const errors = useMemo(() => {
    const result: string[] = [];
    if (!upstreamServiceId) result.push("Select the service that must be ready");
    if (!downstreamServiceId) result.push("Select the service that waits");
    if (
      upstreamServiceId &&
      downstreamServiceId &&
      upstreamServiceId === downstreamServiceId
    ) {
      result.push("A service cannot depend on itself");
    }
    if (upstreamServiceId && downstreamServiceId) {
      const duplicate = existingDependencies.some(
        (dep) =>
          dep.sourceServiceId === upstreamServiceId &&
          dep.targetServiceId === downstreamServiceId,
      );
      if (duplicate) result.push("This dependency already exists");
    }
    if (!reason.trim()) result.push("Provide a reason for this dependency");
    return result;
  }, [
    upstreamServiceId,
    downstreamServiceId,
    existingDependencies,
    reason,
  ]);

  const canSubmit = errors.length === 0 && upstreamServiceId && downstreamServiceId;

  const resetForm = () => {
    setUpstreamServiceId("");
    setDownstreamServiceId("");
    setRelationship("must-be-ready-before");
    setLagDays(0);
    setIsBlocking(true);
    setIsCritical(false);
    setReason("");
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    onConfirm({
      upstreamServiceId,
      downstreamServiceId,
      dependencyType: plannerRelationshipToDependencyType(relationship),
      isBlocking,
      lagDays,
      critical: isCritical,
      reason: reason.trim(),
    });
    resetForm();
    onOpenChange(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetForm();
    onOpenChange(nextOpen);
  };

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add dependency</DialogTitle>
          <DialogDescription>
            Define how two services relate to each other in this event plan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Upstream service */}
          <fieldset>
            <Label htmlFor="upstream">Service that must be ready</Label>
            <Select
              onValueChange={setUpstreamServiceId}
              value={upstreamServiceId}
            >
              <SelectTrigger className="mt-1 w-full" id="upstream">
                <SelectValue placeholder="Select a service..." />
              </SelectTrigger>
              <SelectContent>
                {serviceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </fieldset>

          {/* Downstream service */}
          <fieldset>
            <Label htmlFor="downstream">Service that waits</Label>
            <Select
              onValueChange={setDownstreamServiceId}
              value={downstreamServiceId}
            >
              <SelectTrigger className="mt-1 w-full" id="downstream">
                <SelectValue placeholder="Select a service..." />
              </SelectTrigger>
              <SelectContent>
                {serviceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </fieldset>

          {/* Relationship type */}
          <fieldset>
            <Label htmlFor="relationship">Relationship</Label>
            <Select
              onValueChange={(value) =>
                setRelationship(value as PlannerRelationship)
              }
              value={relationship}
            >
              <SelectTrigger className="mt-1 w-full" id="relationship">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {relationshipOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              {relationshipOptions.find(
                (option) => option.value === relationship,
              )?.description ?? ""}
            </p>
          </fieldset>

          {/* Waiting time */}
          <fieldset>
            <Label htmlFor="lagDays">
              Waiting time in days
              <span className="ml-1 font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Input
              className="mt-1"
              id="lagDays"
              min={0}
              onChange={(event) =>
                setLagDays(Math.max(0, Number(event.target.value)))
              }
              type="number"
              value={lagDays}
            />
          </fieldset>

          {/* Blocking toggle */}
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <Label className="cursor-pointer" htmlFor="isBlocking">
                Blocks progress
              </Label>
              <p className="text-xs text-muted-foreground">
                Required before downstream service can proceed
              </p>
            </div>
            <Switch
              checked={isBlocking}
              id="isBlocking"
              onCheckedChange={setIsBlocking}
            />
          </div>

          {/* High priority toggle */}
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <Label className="cursor-pointer" htmlFor="isCritical">
                High priority connection
              </Label>
              <p className="text-xs text-muted-foreground">
                Marks this dependency as critical path
              </p>
            </div>
            <Switch
              checked={isCritical}
              id="isCritical"
              onCheckedChange={setIsCritical}
            />
          </div>

          {/* Reason */}
          <fieldset>
            <Label htmlFor="reason">
              Reason
              <span className="ml-1 text-danger">*</span>
            </Label>
            <Textarea
              className="mt-1"
              id="reason"
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this dependency exists..."
              value={reason}
            />
          </fieldset>

          {/* Validation errors */}
          {errors.length > 0 ? (
            <div className="rounded-md border border-danger-50 bg-danger-50 p-3 text-xs text-danger">
              <ul className="list-inside list-disc space-y-1">
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button disabled={!canSubmit} onClick={handleSubmit} variant="primary">
            <Icon name="Plus" size={16} />
            Add dependency
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Dependency row                                                     */
/* ------------------------------------------------------------------ */

interface DependencyRowProperties {
  readonly dependency: PlanningSnapshotServiceEdge;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly isConfirmingDelete: boolean;
  readonly onDelete: () => void;
  readonly onStartDelete: () => void;
  readonly onCancelDelete: () => void;
}

function DependencyRow({
  dependency,
  services,
  isConfirmingDelete,
  onDelete,
  onStartDelete,
  onCancelDelete,
}: DependencyRowProperties) {
  const serviceMap = useMemo(
    () => new Map(services.map((service) => [service.id, service])),
    [services],
  );
  const upstream = serviceMap.get(dependency.sourceServiceId);
  const downstream = serviceMap.get(dependency.targetServiceId);
  const upstreamName = upstream?.label ?? dependency.sourceServiceId;
  const downstreamName = downstream?.label ?? dependency.targetServiceId;
  const blockingState = dependency.activeBlocking
    ? {
        label: "Blocks progress",
        variant: "danger" as const,
        detail: `${upstreamName} still needs to be ready before ${downstreamName} can move forward.`,
      }
    : dependency.blocking
      ? {
          label: "Block lifted",
          variant: "success" as const,
          detail: `${upstreamName} is ready, so this dependency is no longer holding ${downstreamName}.`,
        }
      : {
          label: blockingLabel(false),
          variant: "outline" as const,
          detail: "This connection does not block progress.",
        };

  return (
    <div className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/30">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Relationship phrase */}
          <p className="text-sm font-medium text-foreground">
            {dependencyTypePhrase(
              dependency.dependencyType,
              upstreamName,
              downstreamName,
            )}
          </p>

          {/* Badges row */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant={blockingState.variant} className="text-xs">
              {blockingState.label}
            </Badge>
            <Badge
              variant={dependency.critical ? "danger" : "info"}
              className="text-xs"
            >
              {criticalLabel(dependency.critical)}
            </Badge>
            {dependency.lagDays > 0 ? (
              <span className="text-xs text-muted-foreground">
                {lagLabel(dependency.lagDays)}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">No waiting time</span>
            )}
          </div>

          {/* Reason */}
          <p className="mt-2 text-xs text-muted-foreground">
            {dependency.reason ?? (
              <span className="italic text-warning">
                No reason provided
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {blockingState.detail}
          </p>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1">
          {isConfirmingDelete ? (
            <>
              <Tooltip content="Confirm removal">
                <Button
                  className="h-8 w-8"
                  onClick={onDelete}
                  size="icon"
                  variant="ghost"
                >
                  <Icon
                    className="text-danger"
                    name="Check"
                    size={16}
                  />
                </Button>
              </Tooltip>
              <Tooltip content="Cancel">
                <Button
                  className="h-8 w-8"
                  onClick={onCancelDelete}
                  size="icon"
                  variant="ghost"
                >
                  <Icon name="X" size={16} />
                </Button>
              </Tooltip>
            </>
          ) : (
            <Tooltip content="Remove dependency">
              <Button
                className="h-8 w-8"
                onClick={onStartDelete}
                size="icon"
                variant="ghost"
              >
                <Icon name="Trash2" size={16} />
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main view                                                          */
/* ------------------------------------------------------------------ */

export function PlanningDependenciesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningSnapshot(eventId);
  const addDependencyMutation = useAddPlanningDependencyMutation();
  const removeDependencyMutation = useRemovePlanningDependencyMutation();

  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(
    null,
  );

  const snapshot = snapshotQuery.data;
  const dependencies = snapshot?.dependencies ?? [];
  const services = snapshot?.services ?? [];
  const isPlanLocked = snapshot?.lockReadiness.status === "LOCKED";
  const activeBlockingCount = dependencies.filter(
    (dependency) => dependency.activeBlocking,
  ).length;

  const handleAddDependency = (data: {
    readonly upstreamServiceId: string;
    readonly downstreamServiceId: string;
    readonly dependencyType: DependencyType;
    readonly isBlocking: boolean;
    readonly lagDays: number;
    readonly critical: boolean;
    readonly reason: string;
  }) => {
    addDependencyMutation.mutate({ eventId, data });
  };

  const handleDeleteDependency = (dependencyId: string) => {
    removeDependencyMutation.mutate({ eventId, dependencyId });
    setConfirmingDeleteId(null);
  };

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
        <div className="mx-auto max-w-7xl space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                Dependencies
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {isPlanLocked
                  ? "Plan is locked — dependencies are read-only."
                  : `${dependencies.length} dependencies${
                      activeBlockingCount > 0
                        ? ` \u00b7 ${activeBlockingCount} active blocker${
                            activeBlockingCount === 1 ? "" : "s"
                          }`
                        : ""
                    }`}
              </p>
            </div>
            {!isPlanLocked ? (
              <Button
                onClick={() => setAddDialogOpen(true)}
                variant="outline"
              >
                <Icon name="Plus" size={16} />
                Add dependency
              </Button>
            ) : null}
          </div>

          {/* Loading state */}
          {snapshotQuery.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading dependencies...
            </p>
          ) : null}

          {/* Error state */}
          {snapshotQuery.isError ? (
            <div className="rounded-lg border border-danger-50 bg-danger-50 px-4 py-3 text-sm text-danger">
              Failed to load dependencies.
            </div>
          ) : null}

          {/* Empty state */}
          {!snapshotQuery.isLoading &&
          !snapshotQuery.isError &&
          dependencies.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {isPlanLocked
                ? "No dependencies defined."
                : "No dependencies defined yet. Add one to connect services."}
            </p>
          ) : null}

          {/* Dependency list */}
          {!snapshotQuery.isLoading &&
          !snapshotQuery.isError &&
          dependencies.length > 0 ? (
            <div className="space-y-3">
              {dependencies.map((dependency) => (
                <DependencyRow
                  dependency={dependency}
                  isConfirmingDelete={confirmingDeleteId === dependency.id}
                  key={dependency.id}
                  onCancelDelete={() => setConfirmingDeleteId(null)}
                  onDelete={() => handleDeleteDependency(dependency.id)}
                  onStartDelete={() => setConfirmingDeleteId(dependency.id)}
                  services={services}
                />
              ))}
            </div>
          ) : null}

          {/* Add dialog */}
          <AddDependencyDialog
            existingDependencies={dependencies}
            onConfirm={handleAddDependency}
            onOpenChange={setAddDialogOpen}
            open={addDialogOpen}
            services={services}
          />
        </div>
      )}
    </EventWorkspaceShell>
  );
}
