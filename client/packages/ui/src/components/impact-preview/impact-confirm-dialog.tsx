"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { cn } from "../../lib/utils";
import { Badge } from "../../primitives/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../primitives/collapsible";
import { Progress } from "../../primitives/progress";
import { AppDialog } from "../app-dialog";
import type {
  ImpactPreviewData,
  ImpactServiceEntry,
} from "./impact-preview-panel";

type ImpactSeverity = "LOW" | "MEDIUM" | "HIGH";

const SEVERITY_VARIANT: Record<
  ImpactSeverity,
  "destructive" | "secondary" | "outline"
> = {
  HIGH: "destructive",
  MEDIUM: "secondary",
  LOW: "outline",
};

const SEVERITY_LABEL: Record<ImpactSeverity, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

function formatNgn(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  }).format(amount);
}

function ServiceRow({ entry }: { readonly entry: ImpactServiceEntry }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <Badge
        variant={SEVERITY_VARIANT[entry.severity]}
        className="mt-0.5 shrink-0"
      >
        {SEVERITY_LABEL[entry.severity]}
      </Badge>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">
            {entry.serviceName}
          </span>
          <span className="shrink-0 text-xs text-foreground-muted">
            {entry.serviceCategory}
          </span>
        </div>
        <p className="text-xs text-foreground-muted">{entry.whatChanges}</p>
        {entry.costDelta != null && (
          <p className="font-mono text-xs text-danger">
            +{formatNgn(entry.costDelta)}
          </p>
        )}
      </div>
    </div>
  );
}

export interface ImpactConfirmDialogProps {
  readonly open: boolean;
  readonly onGoBack: () => void;
  readonly data: ImpactPreviewData;
  readonly error?: string | null;
  readonly onAccept: () => void;
  readonly accepting?: boolean;
  readonly changedFieldLabel?: string;
}

export function ImpactConfirmDialog({
  open,
  onGoBack,
  data,
  error,
  onAccept,
  accepting,
  changedFieldLabel,
}: ImpactConfirmDialogProps) {
  const { serviceImpacts, budgetDelta, readinessDelta } = data;
  const count = serviceImpacts.length;
  const highCount = serviceImpacts.filter((s) => s.severity === "HIGH").length;

  return (
    <AppDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onGoBack();
      }}
      title="Review change impact"
      className="max-w-lg!"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onGoBack}
            disabled={accepting}
          >
            Go back
          </Button>
          <Button
            size="sm"
            variant={highCount > 0 ? "destructive" : "primary"}
            onClick={onAccept}
            disabled={accepting || !!error}
          >
            {accepting ? "Applying changes…" : "Accept changes"}
          </Button>
        </div>
      }
    >
      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-danger-subtle bg-danger-subtle px-4 py-2 text-sm text-danger">
          <Icon name="AlertTriangle" size={16} />
          {error}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2">
            <Icon
              name={highCount > 0 ? "AlertTriangle" : "Info"}
              className={cn(
                "mt-0.5 size-4 shrink-0",
                highCount > 0 ? "text-danger" : "text-warning",
              )}
            />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                This change affects {count} service{count !== 1 ? "s" : ""}
                {highCount > 0 && (
                  <span className="ml-1 font-normal text-danger">
                    ({highCount} high impact)
                  </span>
                )}
              </p>
              {changedFieldLabel && (
                <p className="text-xs text-foreground-muted">
                  Changing{" "}
                  <span className="font-medium text-foreground">
                    {changedFieldLabel}
                  </span>{" "}
                  will cascade to the following services.
                </p>
              )}
            </div>
          </div>

          {(budgetDelta || readinessDelta) && (
            <div className="space-y-2 rounded-lg border bg-surface-subtle/30 p-3">
              {budgetDelta && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-foreground-muted">Budget impact:</span>
                  <span
                    className={cn(
                      "font-semibold",
                      budgetDelta.estimatedDelta > 0
                        ? "text-danger"
                        : "text-success",
                    )}
                  >
                    {budgetDelta.estimatedDelta > 0 ? "+" : ""}
                    {formatNgn(budgetDelta.estimatedDelta)}
                  </span>
                  {budgetDelta.notes && (
                    <span className="text-xs text-foreground-muted">
                      ({budgetDelta.notes})
                    </span>
                  )}
                </div>
              )}
              {readinessDelta && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-foreground-muted">Readiness</span>
                    <span className="font-mono text-xs">
                      {readinessDelta.before}% →{" "}
                      <span
                        className={
                          readinessDelta.after < readinessDelta.before
                            ? "text-danger"
                            : "text-success"
                        }
                      >
                        {readinessDelta.after}%
                      </span>
                    </span>
                  </div>
                  <Progress
                    value={readinessDelta.after}
                    max={100}
                    className="h-1.5"
                  />
                </div>
              )}
            </div>
          )}

          <Collapsible defaultOpen={count <= 5}>
            <div className="divide-y divide-border">
              {serviceImpacts.slice(0, 5).map((entry) => (
                <ServiceRow key={entry.serviceId} entry={entry} />
              ))}
            </div>
            {count > 5 && (
              <>
                <CollapsibleContent>
                  <div className="divide-y divide-border">
                    {serviceImpacts.slice(5).map((entry) => (
                      <ServiceRow key={entry.serviceId} entry={entry} />
                    ))}
                  </div>
                </CollapsibleContent>
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1 w-full text-xs"
                  >
                    Show all {count} affected services
                  </Button>
                </CollapsibleTrigger>
              </>
            )}
          </Collapsible>
        </div>
      )}
    </AppDialog>
  );
}
