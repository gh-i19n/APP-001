"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";

interface PlanningStatusBarProps {
  readonly packageCount: number;
  readonly unscheduledCount: number;
  readonly dependencyCount: number;
  readonly criticalCount: number;
  readonly implausibleCount: number;
  readonly className?: string;
}

/**
 * Leads the planning workspace with the honest state of the plan and the single
 * next thing worth doing.
 *
 * This exists because the canvas alone cannot tell a planner whether what they
 * are looking at is real. An unscheduled package still occupies a placeholder
 * position on the timeline, so without this summary a plan with no agreed dates
 * and no dependencies looks identical to a fully sequenced one.
 */
export function PlanningStatusBar({
  packageCount,
  unscheduledCount,
  dependencyCount,
  criticalCount,
  implausibleCount,
  className,
}: PlanningStatusBarProps) {
  const scheduledCount = packageCount - unscheduledCount;

  // The next action is ordered by what blocks the most downstream planning:
  // real dates first, then the sequence between packages.
  const guidance =
    unscheduledCount > 0
      ? {
          tone: "warning" as const,
          message:
            unscheduledCount === packageCount
              ? "No package has agreed dates yet. Select a package to set its start and end date — bars shown are placeholders, not a schedule."
              : `${unscheduledCount} of ${packageCount} packages have no agreed dates. Their bars are placeholders until you schedule them.`,
        }
      : dependencyCount === 0
        ? {
            tone: "info" as const,
            message:
              "Every package is scheduled, but none are linked. Add the blockers between packages so the critical path can be calculated.",
          }
        : {
            tone: "success" as const,
            message: `${dependencyCount} dependencies mapped across ${packageCount} packages${
              criticalCount ? `, ${criticalCount} on the critical path` : ""
            }.`,
          };

  return (
    <div
      className={cn(
        "shrink-0 space-y-2 border-b border-border bg-surface px-4 py-3",
        className,
      )}
    >
      <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
        <PlanningStat label="Packages" value={String(packageCount)} />
        <PlanningStat
          label="Scheduled"
          value={`${scheduledCount} of ${packageCount}`}
          muted={scheduledCount === 0}
        />
        <PlanningStat label="Dependencies" value={String(dependencyCount)} />
      </dl>
      <InlineNotice tone={guidance.tone}>{guidance.message}</InlineNotice>
      {implausibleCount > 0 ? (
        <InlineNotice tone="warning">
          {implausibleCount === 1
            ? "One package is scheduled far outside the event window. Check its dates before relying on this timeline."
            : `${implausibleCount} packages are scheduled far outside the event window. Check their dates before relying on this timeline.`}
        </InlineNotice>
      ) : null}
    </div>
  );
}

/** One compact labelled figure in the planning summary row. */
function PlanningStat({
  label,
  value,
  muted = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly muted?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-foreground-muted">{label}</dt>
      <dd
        className={cn(
          "font-medium",
          muted ? "text-foreground-muted" : "text-foreground",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
