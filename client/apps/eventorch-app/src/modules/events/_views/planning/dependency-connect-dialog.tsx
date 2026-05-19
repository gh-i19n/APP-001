"use client";

import { Button } from "@eventorch/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@eventorch/ui/components/dialog";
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
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useMemo, useState } from "react";
import {
  dependencyTypePhrase,
  relationshipOptions,
  plannerRelationshipToDependencyType,
} from "../../lib/dependency-labels";
import type { PlannerRelationship } from "../../lib/dependency-labels";
import type { DependencyType } from "../../types/orchestration";
import type { PlanningSnapshotServiceNode } from "../../types/planning-snapshot";

interface DependencyConnectDialogProperties {
  readonly open: boolean;
  readonly sourceServiceId: string;
  readonly targetServiceId: string;
  readonly services: readonly PlanningSnapshotServiceNode[];
  readonly existingDependencyIds: ReadonlySet<string>;
  readonly onConfirm: (data: {
    readonly upstreamServiceId: string;
    readonly downstreamServiceId: string;
    readonly dependencyType: DependencyType;
    readonly isBlocking: boolean;
    readonly lagDays: number;
    readonly critical: boolean;
    readonly reason: string;
  }) => void;
  readonly onCancel: () => void;
}

export function DependencyConnectDialog({
  open,
  sourceServiceId,
  targetServiceId,
  services,
  existingDependencyIds,
  onConfirm,
  onCancel,
}: DependencyConnectDialogProperties) {
  const [relationship, setRelationship] =
    useState<PlannerRelationship>("must-be-ready-before");
  const [lagDays, setLagDays] = useState(0);
  const [isBlocking, setIsBlocking] = useState(true);
  const [isCritical, setIsCritical] = useState(false);
  const [reason, setReason] = useState("");

  const serviceMap = useMemo(
    () => new Map(services.map((service) => [service.id, service])),
    [services],
  );
  const sourceName = serviceMap.get(sourceServiceId)?.label ?? sourceServiceId;
  const targetName = serviceMap.get(targetServiceId)?.label ?? targetServiceId;

  const dependencyKey = `${sourceServiceId}-${targetServiceId}`;
  const isSelfDependency = sourceServiceId === targetServiceId;
  const isDuplicate = existingDependencyIds.has(dependencyKey);

  const errors = useMemo(() => {
    const result: string[] = [];
    if (isSelfDependency) result.push("A service cannot depend on itself.");
    if (isDuplicate)
      result.push("These services are already connected.");
    if (!reason.trim()) result.push("Provide a reason for this dependency.");
    return result;
  }, [isSelfDependency, isDuplicate, reason]);

  const canSubmit = errors.length === 0 && sourceServiceId && targetServiceId;

  const handleConfirm = () => {
    if (!canSubmit) return;
    onConfirm({
      upstreamServiceId: sourceServiceId,
      downstreamServiceId: targetServiceId,
      dependencyType: plannerRelationshipToDependencyType(relationship),
      isBlocking,
      lagDays,
      critical: isCritical,
      reason: reason.trim(),
    });
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) onCancel();
  };

  const dependencyType = plannerRelationshipToDependencyType(relationship);

  return (
    <Dialog onOpenChange={handleOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect services</DialogTitle>
          <DialogDescription>
            Define how these two services relate to each other.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Connection summary */}
          <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
            <p className="text-foreground">
              <span className="font-semibold">{sourceName}</span>{" "}
              <span className="text-muted-foreground">
                {dependencyTypePhrase(dependencyType, sourceName, targetName)}
              </span>
            </p>
          </div>

          {/* Relationship type */}
          <fieldset>
            <Label htmlFor="connect-relationship">Relationship</Label>
            <Select
              onValueChange={(value) =>
                setRelationship(value as PlannerRelationship)
              }
              value={relationship}
            >
              <SelectTrigger className="mt-1 w-full" id="connect-relationship">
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

          {/* Reason */}
          <fieldset>
            <Label htmlFor="connect-reason">
              Reason
              <span className="ml-1 text-danger">*</span>
            </Label>
            <Textarea
              className="mt-1"
              id="connect-reason"
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this dependency exists..."
              value={reason}
            />
          </fieldset>

          {/* Blocking toggle */}
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <Label
                className="cursor-pointer"
                htmlFor="connect-isBlocking"
              >
                Blocks progress
              </Label>
              <p className="text-xs text-muted-foreground">
                Required before downstream service can proceed
              </p>
            </div>
            <Switch
              checked={isBlocking}
              id="connect-isBlocking"
              onCheckedChange={setIsBlocking}
            />
          </div>

          {/* High priority toggle */}
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <Label
                className="cursor-pointer"
                htmlFor="connect-isCritical"
              >
                High priority connection
              </Label>
              <p className="text-xs text-muted-foreground">
                Marks this dependency as critical path
              </p>
            </div>
            <Switch
              checked={isCritical}
              id="connect-isCritical"
              onCheckedChange={setIsCritical}
            />
          </div>

          {/* Waiting time */}
          <fieldset>
            <Label htmlFor="connect-lagDays">
              Waiting time in days
              <span className="ml-1 font-normal text-muted-foreground">
                (optional)
              </span>
            </Label>
            <Input
              className="mt-1"
              id="connect-lagDays"
              min={0}
              onChange={(event) =>
                setLagDays(Math.max(0, Number(event.target.value)))
              }
              type="number"
              value={lagDays}
            />
          </fieldset>

          {/* Errors and warnings */}
          {isDuplicate ? (
            <div className="rounded-md border border-warning-50 bg-warning-50 p-3 text-xs text-warning">
              <div className="flex items-center gap-2">
                <Icon name="AlertTriangle" size={14} />
                <span>These services are already connected.</span>
              </div>
            </div>
          ) : null}

          {isSelfDependency ? (
            <div className="rounded-md border border-danger-50 bg-danger-50 p-3 text-xs text-danger">
              <div className="flex items-center gap-2">
                <Icon name="AlertCircle" size={14} />
                <span>A service cannot depend on itself.</span>
              </div>
            </div>
          ) : null}

          {errors.length > 0 && !isDuplicate && !isSelfDependency ? (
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
          <Button onClick={onCancel} variant="outline">
            Cancel
          </Button>
          <Button
            disabled={!canSubmit || isSelfDependency || isDuplicate}
            onClick={handleConfirm}
            variant="primary"
          >
            <Icon name="Plus" size={16} />
            Connect services
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
