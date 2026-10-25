"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import { cn } from "../../lib/utils";
import { Badge } from "../../primitives/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../primitives/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../primitives/collapsible";
import { Progress } from "../../primitives/progress";
import { Separator } from "../../primitives/separator";
import { Skeleton } from "../../primitives/skeleton";
import { ActionButton } from "../action-button";

type ImpactSeverity = "LOW" | "MEDIUM" | "HIGH";

export interface ImpactServiceEntry {
  serviceId: string;
  serviceName: string;
  serviceCategory: string;
  whatChanges: string;
  severity: ImpactSeverity;
  reEvaluationStrategy: string;
  costDelta?: number | null;
}

export interface ImpactBudgetDelta {
  estimatedDelta: number;
  notes?: string;
}

export interface ImpactReadinessDelta {
  before: number;
  after: number;
}

export interface ImpactPreviewData {
  serviceImpacts: readonly ImpactServiceEntry[];
  budgetDelta?: ImpactBudgetDelta | null;
  readinessDelta?: ImpactReadinessDelta | null;
  blockingServiceIds?: readonly string[];
}

export interface ImpactPreviewPanelProps {
  readonly data: ImpactPreviewData;
  readonly loading?: boolean;
  readonly error?: string | null;
  readonly onAccept?: () => void;
  readonly onRevert?: () => void;
  readonly accepting?: boolean;
  readonly reverting?: boolean;
  readonly changedFieldLabel?: string;
  readonly className?: string;
}

const severityVariant: Record<
  ImpactSeverity,
  "destructive" | "secondary" | "outline"
> = {
  HIGH: "destructive",
  MEDIUM: "secondary",
  LOW: "outline",
};

const severityLabel: Record<ImpactSeverity, string> = {
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

function formatCurrency(amount: number): string {
  const formatter = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 0,
  });
  return formatter.format(amount);
}

function BudgetDeltaDisplay({ delta }: { delta: ImpactBudgetDelta }) {
  const isPositive = delta.estimatedDelta > 0;
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-foreground-muted">Budget impact:</span>
      <span
        className={cn(
          "font-semibold",
          isPositive ? "text-danger" : "text-success",
        )}
      >
        {isPositive ? "+" : ""}
        {formatCurrency(delta.estimatedDelta)}
      </span>
      {delta.notes && (
        <span className="text-xs text-foreground-muted">({delta.notes})</span>
      )}
    </div>
  );
}

function ReadinessDeltaDisplay({ delta }: { delta: ImpactReadinessDelta }) {
  const change = delta.after - delta.before;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-foreground-muted">Readiness</span>
        <span className="font-mono text-xs">
          {delta.before}% →{" "}
          <span className={change < 0 ? "text-danger" : "text-success"}>
            {delta.after}%
          </span>
        </span>
      </div>
      <Progress value={delta.after} max={100} className="h-1.5" />
    </div>
  );
}

function ServiceImpactRow({ entry }: { entry: ImpactServiceEntry }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <Badge
        variant={severityVariant[entry.severity]}
        className="mt-0.5 shrink-0"
      >
        {severityLabel[entry.severity]}
      </Badge>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">
            {entry.serviceName}
          </span>
          <span className="shrink-0 text-xs text-foreground-muted">
            {entry.serviceCategory}
          </span>
        </div>
        <p className="text-xs text-foreground-muted">{entry.whatChanges}</p>
        {entry.costDelta != null && (
          <p className="text-xs font-mono text-danger">
            +{formatCurrency(entry.costDelta)}
          </p>
        )}
      </div>
    </div>
  );
}

export function ImpactPreviewPanel({
  data,
  loading,
  error,
  onAccept,
  onRevert,
  accepting,
  reverting,
  changedFieldLabel,
  className,
}: ImpactPreviewPanelProps) {
  if (error) {
    return (
      <Card className={cn("border-danger/50", className)}>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-sm text-danger">
            <Icon name="AlertTriangle" className="size-4" />
            {error}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    );
  }

  const { serviceImpacts, budgetDelta, readinessDelta } = data;
  const count = serviceImpacts.length;

  if (count === 0) {
    return (
      <Card className={cn("border-success bg-success-subtle/50", className)}>
        <CardContent className="pt-6">
          <div className="flex items-center gap-2 text-sm text-success">
            <Icon name="CheckCircle" className="size-4" />
            No downstream services are affected by this change.
          </div>
        </CardContent>
      </Card>
    );
  }

  const highCount = serviceImpacts.filter((s) => s.severity === "HIGH").length;

  return (
    <Card
      className={cn(
        highCount > 0 ? "border-danger/30" : "border-warning",
        className,
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <Icon
            name={highCount > 0 ? "AlertTriangle" : "Info"}
            className={cn(
              "size-4",
              highCount > 0 ? "text-danger" : "text-warning",
            )}
          />
          <CardTitle className="text-sm font-semibold">
            This change affects {count} service{count !== 1 ? "s" : ""}
            {highCount > 0 && (
              <span className="ml-1 font-normal text-danger">
                ({highCount} high impact)
              </span>
            )}
          </CardTitle>
        </div>
        {changedFieldLabel && (
          <CardDescription>
            Changing <span className="font-medium">{changedFieldLabel}</span>{" "}
            will cascade to the following services.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {(budgetDelta || readinessDelta) && (
          <div className="space-y-2 rounded-md border bg-surface-subtle/30 p-3">
            {budgetDelta && <BudgetDeltaDisplay delta={budgetDelta} />}
            {readinessDelta && <ReadinessDeltaDisplay delta={readinessDelta} />}
          </div>
        )}

        <Collapsible defaultOpen={count <= 5}>
          <div className="divide-y divide-border">
            {serviceImpacts.slice(0, 5).map((entry) => (
              <ServiceImpactRow key={entry.serviceId} entry={entry} />
            ))}
          </div>
          {count > 5 && (
            <>
              <CollapsibleContent>
                <div className="divide-y divide-border">
                  {serviceImpacts.slice(5).map((entry) => (
                    <ServiceImpactRow key={entry.serviceId} entry={entry} />
                  ))}
                </div>
              </CollapsibleContent>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full text-xs">
                  Show all {count} affected services
                </Button>
              </CollapsibleTrigger>
            </>
          )}
        </Collapsible>

        {(onAccept || onRevert) && (
          <>
            <Separator />
            <div className="flex items-center gap-2">
              {onAccept && (
                <ActionButton
                  type="button"
                  size="sm"
                  variant={highCount > 0 ? "destructive" : "default"}
                  onClick={onAccept}
                  isDisabled={accepting}
                >
                  {accepting ? "Applying..." : "Accept changes"}
                </ActionButton>
              )}
              {onRevert && (
                <ActionButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onRevert}
                  isDisabled={reverting}
                >
                  {reverting ? "Reverting..." : "Revert"}
                </ActionButton>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
