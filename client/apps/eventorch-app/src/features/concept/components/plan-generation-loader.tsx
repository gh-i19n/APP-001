"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { Progress } from "@eventorch/ui/primitives/progress";

import {
  planGenerationCompletedSteps,
  planGenerationPhases,
  type PlanGenerationPhase,
  type PlanGenerationPhaseMeta,
} from "@eventorch/api/contracts/plan-generation";

interface PlanGenerationLoaderProperties {
  readonly phase: PlanGenerationPhase;
}

export function PlanGenerationLoader({
  phase,
}: PlanGenerationLoaderProperties) {
  const isComplete = phase === "done";
  const activeIndex = isComplete
    ? planGenerationPhases.length
    : Math.max(
        0,
        planGenerationPhases.findIndex((entry) => entry.key === phase),
      );
  const completedSteps = planGenerationCompletedSteps(phase);
  const progress = Math.round(
    (completedSteps / planGenerationPhases.length) * 100,
  );
  const activeMeta = isComplete
    ? null
    : (planGenerationPhases[activeIndex] ?? planGenerationPhases[0]);

  return (
    <div className="relative w-full max-w-4xl overflow-hidden rounded-lg border border-border bg-surface">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-primary/8 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-primary/4 blur-3xl" />
      </div>

      <div className="relative grid gap-6 px-6 py-8 sm:px-8 lg:flex lg:items-center lg:gap-10">
        <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
          <span className="inline-flex size-14 items-center justify-center rounded-full border border-primary/30 bg-primary-subtle text-primary">
            {isComplete ? (
              <Icon name="TickCircle" size={28} />
            ) : (
              <span className="relative inline-flex size-7 items-center justify-center">
                <span
                  aria-hidden
                  className="absolute inset-0 animate-ping rounded-full bg-primary/40"
                />
                <Icon className="relative" name="MagicStar" size={20} />
              </span>
            )}
          </span>
          <div className="space-y-2">
            <p
              aria-atomic="true"
              aria-live="polite"
              className="text-primary text-xs font-semibold"
              role="status"
            >
              {isComplete ? "Brief understanding ready" : activeMeta?.label}
            </p>
            <h2 className="text-2xl font-medium tracking-tight text-foreground">
              {isComplete
                ? "Your understanding of the brief is ready."
                : phase === "creating-event"
                  ? "Saving your event draft"
                  : "Uploading and analyzing your brief"}
            </h2>
            <p className="max-w-md text-xs leading-relaxed text-foreground-muted">
              {isComplete
                ? "Redirecting you to the Event Brief workspace\u2026"
                : (activeMeta?.detail ??
                  "Eventorch is preparing your brief for review.")}
            </p>
          </div>
          <div className="w-full max-w-sm space-y-2">
            <Progress
              aria-label="Event creation steps complete"
              className="h-1.5 bg-border"
              value={progress}
            />
            <div className="flex items-center justify-between text-xs text-foreground-muted">
              <span className="font-mono tabular-nums">
                {completedSteps} of {planGenerationPhases.length} steps complete
              </span>
            </div>
          </div>
        </div>

        <ol aria-label="Event brief creation steps" className="space-y-1.5">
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
      </div>
    </div>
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
      aria-current={state === "active" ? "step" : undefined}
      className={cn(
        "flex items-start gap-3 rounded-md border px-3 py-2.5 transition-colors",
        state === "active"
          ? "border-primary/30 bg-primary-subtle/40"
          : "border-transparent",
      )}
    >
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center">
        {state === "done" ? (
          <Icon className="text-success" name="TickCircle" size={18} />
        ) : state === "active" ? (
          <span
            aria-hidden
            className="size-4 animate-spin rounded-full border-2 border-primary/30 border-t-accent"
          />
        ) : (
          <span
            aria-hidden
            className="size-2 rounded-full border border-border bg-surface-subtle"
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-xs font-medium transition-colors",
            state === "done"
              ? "text-foreground"
              : state === "active"
                ? "text-foreground"
                : "text-foreground-muted",
          )}
        >
          {entry.label}
        </p>
        <p className="mt-0.5 text-xs text-foreground-muted">{entry.detail}</p>
      </div>
    </li>
  );
}
