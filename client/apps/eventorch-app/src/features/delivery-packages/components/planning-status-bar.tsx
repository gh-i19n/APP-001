"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";

interface PlanningStatusBarProps {
  readonly packageCount: number;
  readonly unscheduledCount: number;
  readonly packageDependencyCount: number;
  readonly serviceDependencyCount: number;
  readonly criticalCount: number;
  readonly implausibleCount: number;
  readonly suggestionCount?: number;
  readonly suggestionFallbackCount?: number;
  readonly suggestionsPending?: boolean;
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
  packageDependencyCount,
  serviceDependencyCount,
  criticalCount,
  implausibleCount,
  suggestionCount = 0,
  suggestionFallbackCount = 0,
  suggestionsPending = false,
  className,
}: PlanningStatusBarProps) {
  const scheduledCount = packageCount - unscheduledCount;

  const hasDependencyLinks =
    packageDependencyCount + serviceDependencyCount > 0;
  const guidance =
    unscheduledCount > 0
      ? {
          tone: "warning" as const,
          message:
            unscheduledCount === packageCount
              ? "No package has agreed dates yet. Select a package to set its start and end date — bars shown are placeholders, not a schedule."
              : `${unscheduledCount} of ${packageCount} packages have no agreed dates. Their bars are placeholders until you schedule them.`,
        }
      : !hasDependencyLinks && suggestionsPending
        ? {
            tone: "info" as const,
            message:
              "Preparing package and service links from the approved plans. Nothing is added until you choose the links to keep.",
          }
        : !hasDependencyLinks && suggestionCount === 0
          ? {
              tone: "info" as const,
              message:
                "No dependency links yet. Add package links to map the dependency path, or service links to coordinate handoffs.",
            }
          : null;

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
        <PlanningStat
          label="Package links"
          value={String(packageDependencyCount)}
        />
        <PlanningStat
          label="Service links"
          value={String(serviceDependencyCount)}
        />
        <PlanningStat
          label="Dependency path"
          value={`${criticalCount} ${criticalCount === 1 ? "package" : "packages"}`}
          muted={criticalCount === 0}
        />
      </dl>
      {guidance ? (
        <InlineNotice tone={guidance.tone}>{guidance.message}</InlineNotice>
      ) : null}
      {suggestionCount > 0 ? (
        <InlineNotice tone={suggestionFallbackCount > 0 ? "warning" : "info"}>
          {`${suggestionCount} suggested package or service link${suggestionCount === 1 ? "" : "s"} ready to choose. They are not part of the plan until you add them.`}
          {suggestionFallbackCount > 0
            ? ` ${suggestionFallbackCount} ${suggestionFallbackCount === 1 ? "uses" : "use"} planning rules because AI did not return enough supported links.`
            : ""}
        </InlineNotice>
      ) : null}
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
