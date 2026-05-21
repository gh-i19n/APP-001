"use client";

import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import type { PlanningSnapshot } from "../../types/planning-snapshot";

interface PlanningCockpitGuideProperties {
  readonly basePath?: string;
  readonly snapshot?: PlanningSnapshot;
}

const steps = [
  {
    id: "assumptions",
    label: "Assumptions",
    detail: "Attendance, budget, complexity",
  },
  {
    id: "generate",
    label: "Generate",
    detail: "Create or refresh services",
  },
  {
    id: "ready",
    label: "Readiness",
    detail: "Assignments, schedules, blockers",
  },
  {
    id: "lock",
    label: "Lock handoff",
    detail: "Move to coordination",
  },
] as const;

function stepState(
  index: number,
  snapshot: PlanningSnapshot | undefined,
): "done" | "active" | "pending" {
  const hasAssumptions = Boolean(
    snapshot?.eventPlan.attendeeCount &&
      snapshot.eventPlan.planningBudget != null,
  );
  const hasGeneratedPlan = (snapshot?.readiness.totalServices ?? 0) > 0;
  const isReady = snapshot?.lockReadiness.lockable === true;
  const isLocked = snapshot?.lockReadiness.status === "LOCKED";

  const completions = [hasAssumptions, hasGeneratedPlan, isReady || isLocked, isLocked];

  if (completions[index]) return "done";
  if (index === 0 || completions[index - 1]) return "active";
  return "pending";
}

export function PlanningCockpitGuide({
  snapshot,
}: PlanningCockpitGuideProperties) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="grid min-w-0 sm:grid-cols-4">
        {steps.map((step, index) => {
          const state = stepState(index, snapshot);
          const isLast = index === steps.length - 1;

          return (
            <div
              className={cn(
                "relative flex gap-3 border-border px-4 py-4 sm:border-r sm:last:border-r-0",
                state === "done" && "bg-success/5",
                state === "active" && "bg-primary/5",
              )}
              key={step.id}
            >
              {!isLast ? (
                <div className="absolute right-0 top-1/2 hidden h-px w-4 -translate-y-1/2 bg-border sm:block" />
              ) : null}

              {/* Step number circle */}
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  state === "done" && "bg-success text-success-foreground",
                  state === "active" && "bg-primary text-primary-foreground",
                  state === "pending" && "bg-muted text-muted-foreground",
                )}
              >
                {state === "done" ? (
                  <Icon className="text-card" name="CheckCircle2" size={16} />
                ) : (
                  index + 1
                )}
              </div>

              <div className="min-w-0">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    state === "done" && "text-success",
                    state === "active" && "text-primary",
                    state === "pending" && "text-muted-foreground",
                  )}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {state === "done"
                    ? "Complete"
                    : state === "active"
                      ? step.detail
                      : "Waiting"}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
