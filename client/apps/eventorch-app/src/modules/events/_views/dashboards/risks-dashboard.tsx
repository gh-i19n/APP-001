"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { DesignShell } from "./shared/design-shell";
import type { EventorchData, EventorchRisk } from "./shared/design-types";
import { pillClass } from "./shared/design-utils";

function ScaleDots({ value }: { readonly value: number }) {
  return (
    <div className="flex items-center gap-1">
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          className={`w-2 h-2 rounded-full ${index < value ? "bg-ink" : "bg-rule-2"}`}
          key={index}
        />
      ))}
      <span className="text-ink-4 font-mono text-[11px] ml-1.5">{value}/5</span>
    </div>
  );
}

function matrixClass(impact: number, likelihood: number) {
  const score = impact * likelihood;
  if (score >= 16) return "rounded-[5px] h-[52px] relative bg-risk-tint";
  if (score >= 10) return "rounded-[5px] h-[52px] relative bg-warn-tint";
  if (score >= 5) return "rounded-[5px] h-[52px] relative bg-info-tint";
  return "rounded-[5px] h-[52px] relative bg-ok-tint";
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
    crit: "bg-risk",
    high: "bg-warn",
    med: "bg-info",
    low: "bg-ok",
  };

  return (
    <div className="grid grid-cols-[20px_1fr] gap-2.5">
      <div className="relative w-5">
        <span className="text-ink-4 text-[9.5px] font-semibold uppercase tracking-[0.16em] absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap">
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
              <span className="absolute bottom-0.75 right-1.25 text-ink-5 font-mono text-[9px]">
                {cell.impact}-{cell.likelihood}
              </span>
              {cell.risks.slice(0, 1).map((risk) => (
                <span
                  className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-5 h-5 rounded-full text-paper font-mono text-[9px] ${riskPinBg[risk.level] ?? "bg-info"}`}
                  key={risk.code}
                  title={risk.title}
                >
                  {risk.code.replace("R-", "")}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="text-ink-4 text-[9.5px] font-semibold uppercase tracking-[0.16em] mt-2.5 text-center">
          Likelihood
        </div>
      </div>
    </div>
  );
}

function MobileRiskCard({ risk }: { readonly risk: EventorchRisk }) {
  return (
    <article className="rounded-lg border border-rule bg-eo-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink-5">
            {risk.code}
          </div>
          <h2 className="mt-1 text-sm font-semibold leading-snug text-ink">
            {risk.title}
          </h2>
        </div>
        <span
          className={`inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium ${pillClass(risk.level === "crit" ? "risk" : "warn")}`}
        >
          {risk.level.toUpperCase()}
        </span>
      </div>
      {risk.note ? (
        <p className="mt-2 text-xs leading-relaxed text-ink-4">{risk.note}</p>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-3">
        <div>
          <div className="mb-1 text-[10px] uppercase tracking-wider text-ink-5">
            Likelihood
          </div>
          <ScaleDots value={risk.likelihood} />
        </div>
        <div>
          <div className="mb-1 text-[10px] uppercase tracking-wider text-ink-5">
            Impact
          </div>
          <ScaleDots value={risk.impact} />
        </div>
      </div>
      <div className="mt-3">
        <div className="text-[10px] uppercase tracking-wider text-ink-5">
          Mitigation
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-3">
          {risk.mitigation || "No mitigation recorded."}
        </p>
      </div>
    </article>
  );
}

export function EventorchRisksDashboard() {
  return (
    <DesignShell active="risks">
      {}
      {(
        data: EventorchData,
        _actions: { selectWorkstream: (id: string | null) => void },
      ) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
                  06 - Risk register
                </div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">
                  Risks
                </h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  Risk rows are rendered from the current server planning
                  snapshot.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-[5px] border border-rule-2 bg-eo-card px-3 text-xs font-medium text-ink transition-[background,border-color,transform] duration-160 hover:border-ink-5 hover:bg-paper-2 sm:h-[26px] sm:px-2.5 sm:text-[11px]"
                  type="button"
                >
                  <Icon name="Download" size={12} />
                  Export
                </button>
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
                <div className="rounded-lg border border-rule bg-eo-card p-4 text-sm text-ink-4">
                  No risks are present in this snapshot.
                </div>
              )}
            </div>

            <div className="col-span-8 hidden overflow-hidden rounded-lg border border-rule bg-eo-card lg:block">
              <Table className="w-full table-fixed">
                <TableHeader>
                  <TableRow className="bg-paper-2 hover:bg-paper-2">
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold w-[120px]">
                      Code
                    </TableHead>
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold">
                      Risk
                    </TableHead>
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold w-[110px]">
                      Likelihood
                    </TableHead>
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold w-[90px]">
                      Impact
                    </TableHead>
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold">
                      Mitigation
                    </TableHead>
                    <TableHead className="text-ink-4 text-[10.5px] uppercase tracking-[0.12em] font-semibold text-right w-[64px]">
                      Level
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.risks.length ? (
                    data.risks.map((risk) => (
                      <TableRow key={risk.code}>
                        <TableCell className="text-ink-5 font-mono text-[11px] truncate max-w-0">
                          {risk.code}
                        </TableCell>
                        <TableCell className="max-w-0">
                          <div className="text-[13.5px] font-semibold text-ink truncate">
                            {risk.title}
                          </div>
                          <div className="text-ink-4 text-[11.5px] font-normal leading-[1.35] mt-[3px] truncate">
                            {risk.note}
                          </div>
                        </TableCell>
                        <TableCell>
                          <ScaleDots value={risk.likelihood} />
                        </TableCell>
                        <TableCell>
                          <ScaleDots value={risk.impact} />
                        </TableCell>
                        <TableCell className="text-[12.5px] text-ink-3 max-w-0 truncate">
                          {risk.mitigation}
                        </TableCell>
                        <TableCell className="text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass(risk.level === "crit" ? "risk" : "warn")}`}
                          >
                            {risk.level.toUpperCase()}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell className="text-ink-4 text-[12px]" colSpan={6}>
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
              <div className="bg-paper border border-rule rounded-lg p-5">
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">
                  Risk matrix
                </div>
                <h2 className="font-serif text-[28px] font-medium tracking-[-0.01em] text-ink m-0 mb-4">
                  Likelihood & impact
                </h2>
                <RiskMatrix risks={data.risks} />
              </div>
              <div className="bg-paper border border-rule rounded-lg p-5">
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">
                  Severity definition
                </div>
                <div className="grid gap-2.5">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-[13px] bg-eo-card border border-rule rounded-md p-3 px-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass("risk")}`}
                    >
                      CRIT
                    </span>
                    <span>Active mitigation by named owner.</span>
                    <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">
                      Daily
                    </span>
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 items-center text-[13px] bg-eo-card border border-rule rounded-md p-3 px-3.5">
                    <span
                      className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass("warn")}`}
                    >
                      HIGH
                    </span>
                    <span>Mitigation defined and tracked.</span>
                    <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">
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
