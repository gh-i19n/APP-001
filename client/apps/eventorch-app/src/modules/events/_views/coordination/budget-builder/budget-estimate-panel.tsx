"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Badge } from "@eventorch/ui/components/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { formatCurrency as formatCurrencyBase } from "@eventorch/ui/lib/utils";
import type { EventCapability } from "../../../types/corporate-planning";
import type {
  BudgetEstimateAnalysis,
  BudgetEstimateLine,
  BudgetEstimateResponse,
  BudgetVarianceStatus,
} from "../../../types/budget-estimate";

interface BudgetEstimatePanelProps {
  readonly estimate: BudgetEstimateResponse | null;
  readonly currency: string;
  readonly isLoading: boolean;
  readonly isGenerating: boolean;
  readonly isSaving: boolean;
  readonly isApproving: boolean;
  readonly onGenerate: () => void;
  readonly onSaveLines: (lines: readonly BudgetEstimateLine[]) => void;
  readonly onApprove: () => void;
}

const CAPABILITY_LABELS: Record<EventCapability, string> = {
  EVENT_DEFINITION: "Event definition",
  PROGRAMME_AND_EXPERIENCE: "Programme & experience",
  VENUE_AND_PRODUCTION: "Venue & production",
  GUEST_MANAGEMENT: "Guest management",
  HOSPITALITY_AND_TRAVEL: "Hospitality & travel",
  MARKETING_AND_COMMS: "Marketing & comms",
  COMMERCIAL_AND_PROCUREMENT: "Commercial & procurement",
  RISK_AND_COMPLIANCE: "Risk & compliance",
  TEAM_AND_DELIVERY: "Team & delivery",
};

const VARIANCE_META: Record<
  BudgetVarianceStatus,
  { readonly label: string; readonly variant: "success" | "info" | "danger" | "secondary" }
> = {
  UNDER: { label: "Under budget", variant: "success" },
  ON_TARGET: { label: "On target", variant: "info" },
  OVER: { label: "Over budget", variant: "danger" },
  NO_BUDGET: { label: "No budget set", variant: "secondary" },
};

function capabilityLabel(capability: EventCapability | null): string {
  return capability ? CAPABILITY_LABELS[capability] : "General";
}

function formatCurrency(amount: number | null, currency: string): string {
  if (amount === null) return "—";
  return formatCurrencyBase(amount, currency);
}

export function BudgetEstimatePanel({
  estimate,
  currency,
  isLoading,
  isGenerating,
  isSaving,
  isApproving,
  onGenerate,
  onSaveLines,
  onApprove,
}: BudgetEstimatePanelProps) {
  const [editedAmounts, setEditedAmounts] = useState<Record<number, string>>(
    {},
  );

  const draft = estimate?.draft ?? null;
  const analysis = estimate?.analysis ?? null;
  const estimateCurrency = draft?.currency ?? analysis?.currency ?? currency;
  const isApproved = estimate?.status === "APPROVED";
  const isDirty = Object.keys(editedAmounts).length > 0;

  const commitEdits = () => {
    if (!draft) return;
    const nextLines = draft.lines.map((line, index) => {
      const raw = editedAmounts[index];
      if (raw === undefined) return line;
      const parsed = Number.parseFloat(raw);
      return {
        ...line,
        estimatedAmount: Number.isFinite(parsed) ? parsed : line.estimatedAmount,
      };
    });
    onSaveLines(nextLines);
    setEditedAmounts({});
  };

  return (
    <section className="mt-8 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-semibold text-ink">
            Budget estimate
          </h2>
          <p className="mt-1 text-sm text-ink-4">
            An AI-derived estimate from the confirmed brief — scope, location,
            and attendance — measured against your given budget. Advisory: it
            never changes the total you set. Accept it to include it in the
            Concept approval sent to the client.
          </p>
        </div>
        {estimate ? (
          <Badge variant={isApproved ? "success" : "secondary"}>
            {isApproved
              ? `Accepted · v${estimate.latestVersionNumber}`
              : estimate.status === "GENERATED"
                ? "Generated"
                : "Edited draft"}
          </Badge>
        ) : null}
      </div>

      {estimate?.sourceChanged ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning bg-warning-50 px-4 py-3">
          <p className="text-sm text-warning">
            The brief changed since this estimate was generated — its figures may
            be out of date. Regenerate to refresh.
          </p>
          <Button
            variant="primary"
            size="sm"
            disabled={isGenerating}
            onClick={onGenerate}
          >
            {isGenerating ? "Regenerating…" : "Regenerate"}
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <p className="py-4 text-sm text-ink-5">Loading estimate…</p>
      ) : !estimate || !draft ? (
        <div className="rounded-lg border border-rule bg-eo-card p-6 text-center">
          <p className="text-sm text-ink-4">
            No budget estimate yet. Generate one from the confirmed
            Understanding of the Brief.
          </p>
          <div className="mt-4">
            <Button
              variant="primary"
              size="sm"
              disabled={isGenerating}
              onClick={onGenerate}
            >
              {isGenerating ? "Generating…" : "Generate estimate"}
            </Button>
          </div>
        </div>
      ) : (
        <>
          {analysis ? (
            <AnalysisSummary analysis={analysis} currency={estimateCurrency} />
          ) : null}

          {draft.factorsConsidered.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {draft.factorsConsidered.map((factor) => (
                <Badge key={factor} variant="outline">
                  {factor}
                </Badge>
              ))}
            </div>
          ) : null}

          <div className="overflow-x-auto rounded-lg border border-rule">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Line</TableHead>
                  <TableHead>Capability</TableHead>
                  <TableHead className="text-right">Estimated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {draft.lines.map((line, index) => (
                  <TableRow key={`${line.label}-${index}`}>
                    <TableCell>
                      <span className="font-medium text-ink">{line.label}</span>
                      {line.rationale ? (
                        <p className="mt-0.5 text-xs text-ink-5">
                          {line.rationale}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-ink-4">
                        {capabilityLabel(line.capabilityType)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      {isApproved ? (
                        <span className="text-sm text-ink">
                          {formatCurrency(
                            line.estimatedAmount,
                            estimateCurrency,
                          )}
                        </span>
                      ) : (
                        <input
                          aria-label={`Estimated amount for ${line.label}`}
                          className="w-28 rounded-md border border-rule bg-transparent px-2 py-1 text-right text-sm text-ink focus:border-primary focus:outline-none"
                          inputMode="decimal"
                          value={
                            editedAmounts[index] ??
                            String(line.estimatedAmount ?? "")
                          }
                          onChange={(event) =>
                            setEditedAmounts((current) => ({
                              ...current,
                              [index]: event.target.value,
                            }))
                          }
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {draft.assumptions.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-5">
                Assumptions
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink-4">
                {draft.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {!isApproved ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={isApproving}
                onClick={onApprove}
              >
                {isApproving ? "Accepting…" : "Accept estimate"}
              </Button>
              {isDirty ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isSaving}
                  onClick={commitEdits}
                >
                  {isSaving ? "Saving…" : "Save edits"}
                </Button>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                disabled={isGenerating}
                onClick={onGenerate}
              >
                {isGenerating ? "Regenerating…" : "Regenerate"}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function AnalysisSummary({
  analysis,
  currency,
}: {
  readonly analysis: BudgetEstimateAnalysis;
  readonly currency: string;
}) {
  const meta = VARIANCE_META[analysis.status];
  return (
    <div className="grid gap-3 rounded-lg border border-rule bg-eo-card p-4 sm:grid-cols-3">
      <Tile label="Given budget" value={formatCurrency(analysis.givenBudget, currency)} />
      <Tile
        label="Estimated total"
        value={formatCurrency(analysis.estimatedTotal, currency)}
      />
      <div>
        <p className="text-xs text-ink-5">Variance</p>
        <div className="mt-1 flex items-center gap-2">
          <Badge variant={meta.variant}>{meta.label}</Badge>
          {analysis.variance != null && analysis.variancePercent != null ? (
            <span className="text-sm text-ink-4">
              {formatCurrency(analysis.variance, currency)} (
              {analysis.variancePercent > 0 ? "+" : ""}
              {analysis.variancePercent}%)
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div>
      <p className="text-xs text-ink-5">{label}</p>
      <p className="mt-1 text-lg font-semibold text-ink">{value}</p>
    </div>
  );
}
