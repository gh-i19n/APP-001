"use client";

import { Card, CardContent } from "@eventorch/ui/components/card";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";

import {
  planGenerationPhases,
  planGenerationProgress,
  type PlanGenerationPhase,
  type PlanGenerationPhaseMeta,
} from "../types/plan-generation";

interface PlanGenerationLoaderProperties {
  readonly phase: PlanGenerationPhase;
}

export function PlanGenerationLoader({ phase }: PlanGenerationLoaderProperties) {
  const activeIndex = planGenerationPhases.findIndex((entry) => entry.key === phase);
  const isComplete = phase === "done";
  const progress = planGenerationProgress(phase);
  const activeMeta = isComplete
    ? null
    : (planGenerationPhases[activeIndex] ?? planGenerationPhases[0]);

  return (
    <Card className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/60 py-0 shadow-md backdrop-blur">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-secondary/10 blur-3xl" />
      </div>

      <CardContent className="relative grid gap-8 px-6 py-10 sm:px-10 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-12">
        <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
          <span className="inline-flex size-14 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
            {isComplete ? (
              <Icon name="CheckCircle2" size={28} />
            ) : (
              <span className="relative inline-flex size-7 items-center justify-center">
                <span
                  aria-hidden
                  className="absolute inset-0 animate-ping rounded-full bg-primary/40"
                />
                <Icon className="relative" name="LucideSparkles" size={20} />
              </span>
            )}
          </span>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              {isComplete ? "Plan ready" : "Eventorch is working"}
            </p>
            <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
              {isComplete
                ? "Your blueprint is ready."
                : "Building your event blueprint"}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
              {isComplete
                ? "Redirecting you to the planning workspace…"
                : (activeMeta?.detail ??
                  "Eventorch is reasoning through your brief step by step.")}
            </p>
          </div>
          <div className="w-full max-w-sm space-y-2">
            <Progress className="h-2" value={progress} />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{progress}% complete</span>
              <span>
                Step {Math.min(activeIndex + 1, planGenerationPhases.length)} of{" "}
                {planGenerationPhases.length}
              </span>
            </div>
          </div>
        </div>

        <ol className="space-y-2">
          {planGenerationPhases.map((entry, index) => (
            <PhaseRow
              activeIndex={activeIndex}
              entry={entry}
              index={index}
              isComplete={isComplete}
              key={entry.key}
            />
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

interface PhaseRowProperties {
  readonly activeIndex: number;
  readonly entry: PlanGenerationPhaseMeta;
  readonly index: number;
  readonly isComplete: boolean;
}

function PhaseRow({
  activeIndex,
  entry,
  index,
  isComplete,
}: PhaseRowProperties) {
  const state: "done" | "active" | "pending" = isComplete
    ? "done"
    : index < activeIndex
      ? "done"
      : index === activeIndex
        ? "active"
        : "pending";

  return (
    <li
      className={cn(
        "flex items-start gap-3 rounded-lg border border-transparent px-3 py-2.5 transition-colors",
        state === "active" && "border-primary/30 bg-primary/5",
      )}
    >
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center">
        {state === "done" ? (
          <Icon className="text-success" name="CheckCircle2" size={18} />
        ) : state === "active" ? (
          <span
            aria-hidden
            className="size-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary"
          />
        ) : (
          <span
            aria-hidden
            className="size-2 rounded-full border border-border bg-muted"
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-sm font-medium transition-colors",
            state === "done"
              ? "text-foreground"
              : state === "active"
                ? "text-foreground"
                : "text-muted-foreground",
          )}
        >
          {entry.label}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{entry.detail}</p>
      </div>
    </li>
  );
}
