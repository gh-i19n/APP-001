"use client";

import { MainButton } from "@eventorch/ui/lib/button/index";
import { cn } from "@eventorch/ui/lib/utils";
import type { EventRisk, RiskPriority } from "../../types/event-risk";

const likelihoodLevels: readonly RiskPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];
const impactLevels = [...likelihoodLevels].reverse();

type ExposureBand = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
const exposureBands: readonly ExposureBand[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

const levelScore: Record<RiskPriority, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const bandClasses: Record<ExposureBand, string> = {
  LOW: "border-success/40 bg-success-subtle hover:bg-success-subtle",
  MEDIUM: "border-info-blue/40 bg-info-blue-subtle hover:bg-info-blue-subtle",
  HIGH: "border-warning/40 bg-warning-subtle hover:bg-warning-subtle",
  CRITICAL: "border-danger/40 bg-danger-subtle hover:bg-danger-subtle",
};

export interface RiskMatrixPosition {
  readonly impact: RiskPriority;
  readonly likelihood: RiskPriority;
}

interface RiskMatrixProperties {
  readonly risks: readonly EventRisk[];
  readonly selectedPosition: RiskMatrixPosition | null;
  readonly onPositionSelect: (position: RiskMatrixPosition | null) => void;
}

function exposureBand(impact: RiskPriority, likelihood: RiskPriority): ExposureBand {
  const score = levelScore[impact] * levelScore[likelihood];
  if (score >= 10) return "CRITICAL";
  if (score >= 6) return "HIGH";
  if (score >= 3) return "MEDIUM";
  return "LOW";
}

function formatLevel(level: RiskPriority): string {
  return level.charAt(0) + level.slice(1).toLowerCase();
}

function samePosition(
  first: RiskMatrixPosition | null,
  second: RiskMatrixPosition,
): boolean {
  return first?.impact === second.impact && first.likelihood === second.likelihood;
}

export function RiskMatrix({
  risks,
  selectedPosition,
  onPositionSelect,
}: RiskMatrixProperties) {
  const hasRisks = risks.length > 0;

  return (
    <section
      aria-labelledby="risk-matrix-title"
      className={cn("rounded-lg border border-border bg-surface p-4 sm:p-5")}
    >
      <div className={cn("flex flex-wrap items-start justify-between gap-2")}>
        <div>
          <h2
            className={cn("m-0 text-lg font-semibold")}
            id="risk-matrix-title"
          >
            Risk matrix
          </h2>
          <p className={cn("mb-0 mt-1 text-sm text-foreground-muted")}>
            Signals waiting for review and risks in the register, grouped by
            likelihood and impact.
          </p>
        </div>
        <p className={cn("m-0 text-sm text-foreground-muted")}>
          {risks.length} current {risks.length === 1 ? "item" : "items"}
        </p>
      </div>

      <div
        aria-label="Risk likelihood and impact matrix"
        className={cn("mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2")}
        role="group"
      >
        <span
          className={cn("self-end pb-2 text-xs font-medium text-foreground-muted")}
        >
          Impact
        </span>
        <div className={cn("grid grid-cols-4 gap-1.5 text-center")}>
          {likelihoodLevels.map((level) => (
            <span
              className={cn("text-xs font-medium text-foreground-muted")}
              key={level}
            >
              {formatLevel(level)}
            </span>
          ))}
        </div>

        <div className={cn("grid grid-rows-4 gap-1.5")}>
          {impactLevels.map((level) => (
            <span
              className={cn("flex min-h-14 items-center text-xs font-medium text-foreground-muted")}
              key={level}
            >
              {formatLevel(level)}
            </span>
          ))}
        </div>
        <div className={cn("grid grid-cols-4 gap-1.5")}>
          {impactLevels.flatMap((impact) =>
            likelihoodLevels.map((likelihood) => {
              const position = { impact, likelihood };
              const cellRisks = risks.filter(
                (risk) =>
                  risk.impact === impact && risk.likelihood === likelihood,
              );
              const band = exposureBand(impact, likelihood);
              const selected = samePosition(selectedPosition, position);

              return cellRisks.length ? (
                <MainButton
                  aria-label={`${cellRisks.length} ${cellRisks.length === 1 ? "risk" : "risks"}, ${formatLevel(band)} exposure, ${formatLevel(impact)} impact and ${formatLevel(likelihood)} likelihood`}
                  aria-pressed={selected}
                  className={cn(
                    "h-auto min-h-14 w-full flex-col items-start justify-center gap-1 whitespace-normal rounded-md border px-2 py-2 text-left",
                    bandClasses[band],
                    selected && "ring-2 ring-primary",
                  )}
                  key={`${impact}-${likelihood}`}
                  onClick={() =>
                    onPositionSelect(selected ? null : position)
                  }
                  variant="ghost"
                >
                  <span className={cn("text-xs font-semibold")}>
                    {cellRisks.length} {cellRisks.length === 1 ? "risk" : "risks"}
                  </span>
                  <span className={cn("text-xs text-foreground-muted")}>
                    {formatLevel(band)} exposure
                  </span>
                </MainButton>
              ) : (
                <div
                  aria-label={`No risks, ${formatLevel(band)} exposure, ${formatLevel(impact)} impact and ${formatLevel(likelihood)} likelihood`}
                  className={cn(
                    "flex min-h-14 items-center justify-center rounded-md border text-xs text-foreground-muted",
                    bandClasses[band],
                  )}
                  key={`${impact}-${likelihood}`}
                  role="img"
                >
                  0
                </div>
              );
            }),
          )}
        </div>
      </div>

      <div className={cn("mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between")}>
        <div aria-label="Exposure bands" className={cn("flex flex-wrap gap-x-3 gap-y-1")} role="group">
          {exposureBands.map((band) => (
            <span className={cn("inline-flex items-center gap-1.5 text-xs text-foreground-muted")} key={band}>
              <span aria-hidden="true" className={cn("size-3 rounded-sm border", bandClasses[band])} />
              {formatLevel(band)} exposure
            </span>
          ))}
        </div>
        <div className={cn("flex flex-wrap items-center justify-between gap-2")}>
          <p aria-live="polite" className={cn("m-0 text-xs text-foreground-muted")}>
            {selectedPosition
              ? `Showing ${formatLevel(selectedPosition.impact)} impact and ${formatLevel(selectedPosition.likelihood)} likelihood below.`
              : hasRisks
                ? "Select a populated cell to filter the risk lists. Shading uses impact × likelihood."
                : "New signals and recorded risks will appear here."}
          </p>
          {selectedPosition ? (
            <MainButton
              className={cn("h-auto min-h-11 px-2 py-1 sm:min-h-8")}
              onClick={() => onPositionSelect(null)}
              size="sm"
              variant="ghost"
            >
              Clear matrix filter
            </MainButton>
          ) : null}
        </div>
      </div>
    </section>
  );
}
