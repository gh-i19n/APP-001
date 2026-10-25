"use client";

import type {
  EventRisk,
  RiskPriority,
} from "@eventorch/api/contracts/event-risk";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";

const likelihoodLevels: readonly RiskPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
];
const impactLevels: readonly RiskPriority[] = [...likelihoodLevels].reverse();
const exposureBands = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

type ExposureBand = (typeof exposureBands)[number];

const levelScore: Record<RiskPriority, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
};

const bandClasses: Record<ExposureBand, string> = {
  LOW: "bg-success-subtle text-foreground hover:bg-success-subtle",
  MEDIUM: "bg-info-blue-subtle text-foreground hover:bg-info-blue-subtle",
  HIGH: "bg-warning-subtle text-foreground hover:bg-warning-subtle",
  CRITICAL: "bg-danger-subtle text-foreground hover:bg-danger-subtle",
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

function exposureBand(
  impact: RiskPriority,
  likelihood: RiskPriority,
): ExposureBand {
  const score = levelScore[impact] * levelScore[likelihood];
  if (score >= 10) return "CRITICAL";
  if (score >= 6) return "HIGH";
  if (score >= 3) return "MEDIUM";
  return "LOW";
}

function formatLevel(level: RiskPriority): string {
  return level.charAt(0) + level.slice(1).toLowerCase();
}

function matchesPosition(
  first: RiskMatrixPosition | null,
  second: RiskMatrixPosition,
): boolean {
  return (
    first?.impact === second.impact && first.likelihood === second.likelihood
  );
}

export function RiskMatrix({
  risks,
  selectedPosition,
  onPositionSelect,
}: RiskMatrixProperties) {
  return (
    <section
      aria-labelledby="risk-matrix-title"
      className={cn("rounded-lg border border-border bg-surface p-4 sm:p-5")}
    >
      <div className={cn("flex items-center justify-between gap-3")}>
        <div className={cn("flex items-center gap-2")}>
          <Icon name="Diagram" size={16} />
          <h2
            className={cn("m-0 text-sm font-semibold")}
            id="risk-matrix-title"
          >
            Risk matrix
          </h2>
        </div>
        <span className={cn("shrink-0 text-xs text-foreground-muted")}>
          {risks.length} plotted
        </span>
      </div>

      <div
        aria-label="Risk likelihood and impact matrix"
        className={cn(
          "mt-5 grid w-full grid-cols-[1rem_auto_minmax(0,1fr)] gap-x-2 gap-y-2 sm:grid-cols-[1.5rem_auto_minmax(0,1fr)]",
        )}
        role="group"
      >
        <span
          className={cn(
            "col-start-1 row-span-2 row-start-2 flex w-4 items-center justify-center text-xs font-medium text-foreground-muted",
          )}
        >
          <span className={cn("shrink-0 -rotate-90 whitespace-nowrap")}>
            Impact
          </span>
        </span>
        <span
          className={cn(
            "col-start-3 row-start-1 text-center text-xs font-medium text-foreground-muted",
          )}
        >
          Likelihood
        </span>
        <span aria-hidden="true" className={cn("col-start-2 row-start-2")} />
        <div
          className={cn(
            "col-start-3 row-start-2 grid min-w-0 grid-cols-4 gap-1 text-center text-xs text-foreground-muted",
          )}
        >
          {likelihoodLevels.map((level) => (
            <span key={level}>{formatLevel(level)}</span>
          ))}
        </div>
        <div
          className={cn(
            "col-start-2 row-start-3 grid w-14 grid-rows-4 items-center gap-1 text-xs text-foreground-muted sm:w-16",
          )}
        >
          {impactLevels.map((impact) => (
            <span key={impact}>{formatLevel(impact)}</span>
          ))}
        </div>
        <div
          className={cn(
            "col-start-3 row-start-3 grid min-w-0 grid-cols-4 gap-1",
          )}
        >
          {impactLevels.flatMap((impact) =>
            likelihoodLevels.map((likelihood) => {
              const position = { impact, likelihood };
              const cellRisks = risks.filter(
                (risk) =>
                  risk.impact === impact && risk.likelihood === likelihood,
              );
              const band = exposureBand(impact, likelihood);
              const selected = matchesPosition(selectedPosition, position);
              const cellLabel = `${cellRisks.length} ${cellRisks.length === 1 ? "risk" : "risks"}, ${formatLevel(band)} exposure, ${formatLevel(impact)} impact and ${formatLevel(likelihood)} likelihood`;
              const cellClasses = cn(
                "relative flex h-14 min-h-0 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-sm border border-border p-0 sm:h-16 md:h-20",
                bandClasses[band],
                selected && "z-10 ring-2 ring-inset ring-primary",
              );

              return cellRisks.length ? (
                <ActionButton
                  key={`${impact}-${likelihood}`}
                  type="button"
                  variant="ghost"
                  aria-label={cellLabel}
                  aria-pressed={selected}
                  className={cn(cellClasses, "text-base font-semibold")}
                  title={`${cellRisks.length} ${cellRisks.length === 1 ? "risk" : "risks"} · ${formatLevel(impact)} impact · ${formatLevel(likelihood)} likelihood`}
                  onClick={() => onPositionSelect(selected ? null : position)}
                >
                  <span className={cn("tabular-nums")}>{cellRisks.length}</span>
                  <span className={cn("text-xs font-normal")}>
                    {cellRisks.length === 1 ? "risk" : "risks"}
                  </span>
                </ActionButton>
              ) : (
                <div
                  key={`${impact}-${likelihood}`}
                  aria-label={cellLabel}
                  role="img"
                  className={cn(cellClasses)}
                />
              );
            }),
          )}
        </div>
      </div>

      <div
        className={cn(
          "mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3",
        )}
      >
        <div
          aria-label="Exposure bands"
          className={cn("flex flex-wrap items-center gap-x-5 gap-y-2")}
          role="group"
        >
          {exposureBands.map((band) => (
            <span
              className={cn(
                "inline-flex items-center gap-2 text-xs text-foreground-muted",
              )}
              key={band}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-3 rounded-sm border border-border",
                  bandClasses[band],
                )}
              />
              {formatLevel(band)} exposure
            </span>
          ))}
        </div>
        <div className={cn("flex flex-wrap items-center gap-3")}>
          <p
            aria-live="polite"
            className={cn("m-0 text-xs text-foreground-muted")}
          >
            {selectedPosition
              ? `Showing risks with ${formatLevel(selectedPosition.impact)} impact and ${formatLevel(selectedPosition.likelihood)} likelihood.`
              : risks.length
                ? "Select a count to filter the risks below."
                : "New risks will appear here."}
          </p>
          {selectedPosition ? (
            <ActionButton
              type="button"
              className={cn("min-h-11 sm:min-h-8")}
              onClick={() => onPositionSelect(null)}
              size="sm"
              variant="ghost"
            >
              Clear filter
            </ActionButton>
          ) : null}
        </div>
      </div>
    </section>
  );
}
