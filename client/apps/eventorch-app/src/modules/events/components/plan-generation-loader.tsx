"use client";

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

export function PlanGenerationLoader({
  phase,
}: PlanGenerationLoaderProperties) {
  const activeIndex = planGenerationPhases.findIndex(
    (entry) => entry.key === phase,
  );
  const isComplete = phase === "done";
  const progress = planGenerationProgress(phase);
  const activeMeta = isComplete
    ? null
    : (planGenerationPhases[activeIndex] ?? planGenerationPhases[0]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-rule bg-eo-card max-w-4xl w-full">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-accent/8 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-accent/4 blur-3xl" />
      </div>

      <div className="relative grid gap-6 px-6 py-8 sm:px-8 lg:grid-cols-[auto_1fr] lg:gap-10 lg:items-center">
        <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
          <span className="inline-flex size-14 items-center justify-center rounded-full border border-accent/30 bg-accent-tint text-accent">
            {isComplete ? (
              <Icon name="CheckCircle2" size={28} />
            ) : (
              <span className="relative inline-flex size-7 items-center justify-center">
                <span
                  aria-hidden
                  className="absolute inset-0 animate-ping rounded-full bg-accent/40"
                />
                <Icon className="relative" name="LucideSparkles" size={20} />
              </span>
            )}
          </span>
          <div className="space-y-2">
            <p className="text-accent text-[10.5px] font-semibold uppercase tracking-[0.16em]">
              {isComplete ? "Plan ready" : "Eventorch is working"}
            </p>
            <h2 className="font-serif text-[24px] font-medium tracking-[-0.01em] text-ink">
              {isComplete
                ? "Your blueprint is ready."
                : "Building your event blueprint"}
            </h2>
            <p className="max-w-md text-[13px] leading-relaxed text-ink-4">
              {isComplete
                ? "Redirecting you to the planning workspace\u2026"
                : (activeMeta?.detail ??
                  "Eventorch is reasoning through your brief step by step.")}
            </p>
          </div>
          <div className="w-full max-w-sm space-y-2">
            <div className="h-1.5 rounded-full overflow-hidden bg-rule">
              <span
                className="block h-full rounded-full bg-accent"
                style={{ width: `${progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[12px] text-ink-4">
              <span className="font-mono tabular-nums">
                {progress}% complete
              </span>
              <span className="font-mono tabular-nums">
                Step {Math.min(activeIndex + 1, planGenerationPhases.length)} of{" "}
                {planGenerationPhases.length}
              </span>
            </div>
          </div>
        </div>

        <ol className="space-y-1.5">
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
      className={cn(
        "flex items-start gap-3 rounded-md border px-3 py-2.5 transition-colors",
        state === "active"
          ? "border-accent/30 bg-accent-tint/40"
          : "border-transparent",
      )}
    >
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center">
        {state === "done" ? (
          <Icon className="text-ok" name="CheckCircle2" size={18} />
        ) : state === "active" ? (
          <span
            aria-hidden
            className="size-4 animate-spin rounded-full border-2 border-accent/30 border-t-accent"
          />
        ) : (
          <span
            aria-hidden
            className="size-2 rounded-full border border-rule-2 bg-paper-2"
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[13px] font-medium transition-colors",
            state === "done"
              ? "text-ink"
              : state === "active"
                ? "text-ink"
                : "text-ink-4",
          )}
        >
          {entry.label}
        </p>
        <p className="mt-0.5 text-[12px] text-ink-4">{entry.detail}</p>
      </div>
    </li>
  );
}
