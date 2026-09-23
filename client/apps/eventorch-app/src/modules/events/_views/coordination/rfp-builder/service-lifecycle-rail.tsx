"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";

/** Where a rail stage sits relative to the service's current position. */
export type ServiceLifecycleStageState = "done" | "current" | "upcoming";

export interface ServiceLifecycleStage {
  /** Stable key for React and for callers to match against. */
  readonly key: string;
  /** The stage name shown to the planner (e.g. "Sourcing"). */
  readonly label: string;
  /** Completed, the service's current position, or still ahead. */
  readonly state: ServiceLifecycleStageState;
}

export interface ServiceLifecycleRailProps {
  /** The ordered life stages of one service, earliest first. */
  readonly stages: readonly ServiceLifecycleStage[];
  /** Extra classes for the caller (spacing within the workspace). */
  readonly className?: string;
}

/**
 * The service's journey as a compact, scannable checklist: a success check for
 * each completed stage, the current stage in the primary colour, upcoming
 * stages muted — laid out in two columns and separated by whitespace alone, no
 * dividers or boxes. It is pure presentation; the caller computes each stage's
 * state from the engagement status and passes it in.
 */
export function ServiceLifecycleRail({ stages, className }: ServiceLifecycleRailProps) {
  return (
    <div className={cn("grid gap-x-8 gap-y-6 sm:grid-cols-2", className)}>
      {stages.map((stage) => (
        <div className={cn("flex items-center gap-2.5")} key={stage.key}>
          <Icon
            className={cn(
              "shrink-0",
              stage.state === "done"
                ? "text-success"
                : stage.state === "current"
                  ? "text-primary"
                  : "text-foreground-muted",
            )}
            name={stage.state === "done" ? "TickCircle" : "RecordCircle"}
            size={16}
          />
          <span
            className={cn(
              "text-xs",
              stage.state === "current"
                ? "font-medium text-primary"
                : stage.state === "done"
                  ? "text-foreground"
                  : "text-foreground-muted",
            )}
          >
            {stage.label}
          </span>
        </div>
      ))}
    </div>
  );
}
