"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button";
import { DesignShell } from "../dashboards/shared/design-shell";
import type {
  EventorchData,
  EventorchRisk,
} from "../dashboards/shared/design-types";
import { pillClass } from "../dashboards/shared/design-utils";

function ScaleDots({ value }: { readonly value: number }) {
  return (
    <div className="flex items-center gap-1">
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          className={cn("w-2 h-2 rounded-full", index < value ? "bg-foreground" : "bg-border-strong")}
          key={index}
        />
      ))}
      <span className="text-foreground-muted font-mono text-xs ml-1.5">{value}/5</span>
    </div>
  );
}

function matrixClass(impact: number, likelihood: number) {
  const score = impact * likelihood;
  if (score >= 16) return "rounded-md h-12 relative bg-danger-subtle";
  if (score >= 10) return "rounded-md h-12 relative bg-warning-subtle";
  if (score >= 5) return "rounded-md h-12 relative bg-primary-subtle";
  return "rounded-md h-12 relative bg-success-subtle";
}

function RiskMatrix({ risks }: { readonly risks: readonly EventorchRisk[] }) {
  const cells = [5, 4, 3, 2, 1].flatMap((impact) =>
    [1, 2, 3, 4, 5].map((likelihood) => {
      const inCell = risks.filter(
        (risk) => risk.impact === impact && risk.likelihood === likelihood,
      );

      return { impact, likelihood, risks: inCell };
    }),
  );

  const riskPinBg: Record<string, string> = {
    crit: "bg-danger",
    high: "bg-warning",
    med: "bg-primary",
    low: "bg-success",
  };

  return (
    <div className="grid grid-cols-[auto_1fr] gap-2.5">
      <div className="relative w-5">
        <span className="text-foreground-muted text-xs font-semibold absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap">
          Impact
        </span>
      </div>
      <div>
        <div className="grid grid-cols-5 gap-1">
          {cells.map((cell) => (
            <div
              className={matrixClass(cell.impact, cell.likelihood)}
              key={`${cell.impact}-${cell.likelihood}`}
            >
              <span className="absolute bottom-0.75 right-1.25 text-foreground-muted font-mono text-xs">
                {cell.impact}-{cell.likelihood}
              </span>
              {cell.risks.slice(0, 1).map((risk) => (
                <span
                  className={cn("absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-5 h-5 rounded-full text-surface font-mono text-xs", riskPinBg[risk.level] ?? "bg-primary")}
                  key={risk.code}
                  title={risk.title}
                >
                  {risk.code.replace("R-", "")}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="text-foreground-muted text-xs font-semibold mt-2.5 text-center">
          Likelihood
        </div>
      </div>
    </div>
  );
}

function MobileRiskCard({ risk }: { readonly risk: EventorchRisk }) {
  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-xs text-foreground-muted">
            {risk.code}
          </div>
          <h2 className="mt-1 text-sm font-semibold leading-snug text-foreground">
            {risk.title}
          </h2>
        </div>
        <span
          className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium", pillClass(risk.level === "crit" ? "risk" : "warn"))}
        >
          {risk.level.toUpperCase()}
        </span>
      </div>
      {risk.note ? (
        <p className="mt-2 text-xs leading-relaxed text-foreground-muted">{risk.note}</p>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3">
        <div>
          <div className="mb-1 text-xs text-foreground-muted">
            Likelihood
          </div>
          <ScaleDots value={risk.likelihood} />
        </div>
        <div>
          <div className="mb-1 text-xs text-foreground-muted">
            Impact
          </div>
          <ScaleDots value={risk.impact} />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-xs text-foreground-muted">
          Mitigation
        </div>
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
          {risk.mitigation || "No mitigation recorded."}
        </p>
      </div>
    </article>
  );
}

export function RisksView() {
  return (
    <DesignShell active="control">
      {}
      {(data: EventorchData) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="border-b border-border px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <AiGeneratedMarker className="mb-2" label="Risk register" />
                <h1 className="font-serif text-3xl font-normal tracking-tight text-foreground mb-1.5 m-0">
                  Risks
                </h1>
                <p className="text-foreground-muted text-sm max-w-2xl">
                  Risk rows are rendered from the current server planning
                  snapshot.
                </p>
              </div>
              <div className="flex gap-2">
                <MainButton
                  className="h-10 justify-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-xs font-medium text-foreground shadow-none transition-all duration-160 hover:border-foreground-muted hover:bg-surface-subtle sm:h-6 sm:px-2.5 sm:text-xs"
                  type="button"
                  variant="ghost"
                >
                  <Icon name="Download" size={12} />
                  Export
                </MainButton>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 px-4 pb-10 pt-5 sm:px-6 lg:grid-cols-12 lg:px-10 lg:pb-14 lg:pt-6">
            <div className="space-y-2 lg:hidden">
              {data.risks.length ? (
                data.risks.map((risk) => (
                  <MobileRiskCard key={risk.code} risk={risk} />
                ))
              ) : (
                <div className="rounded-lg border border-border bg-surface p-4 text-sm text-foreground-muted">
                  No risks are present in this snapshot.
                </div>
              )}
            </div>

            <div className="col-span-8 hidden overflow-hidden rounded-lg border border-border bg-surface lg:block">
              <Table className="w-full table-fixed">
                <TableHeader>
                  <TableRow className="bg-surface-subtle hover:bg-surface-subtle">
                    <TableHead className="text-foreground-muted text-xs font-semibold w-28">
                      Code
                    </TableHead>
                    <TableHead className="text-foreground-muted text-xs font-semibold">
                      Risk
                    </TableHead>
                    <TableHead className="text-foreground-muted text-xs font-semibold w-28">
                      Likelihood
                    </TableHead>
                    <TableHead className="text-foreground-muted text-xs font-semibold w-20">
                      Impact
                    </TableHead>
                    <TableHead className="text-foreground-muted text-xs font-semibold">
                      Mitigation
                    </TableHead>
                    <TableHead className="text-foreground-muted text-xs font-semibold text-right w-16">
                      Level
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.risks.length ? (
                    data.risks.map((risk) => (
                      <TableRow key={risk.code}>
                        <TableCell className="text-foreground-muted font-mono text-xs truncate max-w-0">
                          {risk.code}
                        </TableCell>
                        <TableCell className="max-w-0">
                          <div className="text-sm font-semibold text-foreground truncate">
                            {risk.title}
                          </div>
                          <div className="text-foreground-muted text-xs font-normal leading-snug mt-px truncate">
                            {risk.note}
                          </div>
                        </TableCell>
                        <TableCell>
                          <ScaleDots value={risk.likelihood} />
                        </TableCell>
                        <TableCell>
                          <ScaleDots value={risk.impact} />
                        </TableCell>
                        <TableCell className="text-xs text-foreground-muted max-w-0 truncate">
                          {risk.mitigation}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={cn("inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap", pillClass(risk.level === "crit" ? "risk" : "warn"))}
                          >
                            {risk.level.toUpperCase()}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell className="text-foreground-muted text-xs" colSpan={6}>
                        <div className="py-4">
                          No risks are present in this snapshot.
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <aside className="grid content-start gap-5 lg:col-span-4">
              <div className="bg-surface border border-border rounded-lg p-5">
                <div className="text-foreground-muted text-xs font-medium mb-1.5">
                  Risk matrix
                </div>
                <h2 className="text-2xl font-medium tracking-tight text-foreground m-0 mb-4">
                  Likelihood & impact
                </h2>
                <RiskMatrix risks={data.risks} />
              </div>
              <div className="bg-surface border border-border rounded-lg p-5">
                <div className="text-foreground-muted text-xs font-medium mb-1.5">
                  Severity definition
                </div>
                <div className="grid gap-2.5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-xs bg-surface border border-border rounded-md p-3 px-3.5">
                    <span
                      className={cn("inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap", pillClass("risk"))}
                    >
                      CRIT
                    </span>
                    <span>Active mitigation by named owner.</span>
                    <span className="text-foreground-muted font-mono text-xs tracking-wider">
                      Daily
                    </span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-xs bg-surface border border-border rounded-md p-3 px-3.5">
                    <span
                      className={cn("inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap", pillClass("warn"))}
                    >
                      HIGH
                    </span>
                    <span>Mitigation defined and tracked.</span>
                    <span className="text-foreground-muted font-mono text-xs tracking-wider">
                      Weekly
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}
    </DesignShell>
  );
}
