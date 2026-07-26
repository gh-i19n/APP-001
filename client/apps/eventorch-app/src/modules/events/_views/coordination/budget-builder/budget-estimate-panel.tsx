"use client";

import { useEffect, useState } from "react";
import { Button } from "@eventorch/ui/components/button";
import { Badge } from "@eventorch/ui/components/badge";
import { Input } from "@eventorch/ui/components/input";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { formatCurrency as formatCurrencyBase } from "@eventorch/ui/lib/utils";
import { capabilityLabel } from "./budget-categories";
import type {
  BudgetEstimateAnalysis,
  BudgetEstimateLine,
  BudgetEstimateResponse,
  BudgetVarianceStatus,
  ResolveUncataloguedPayload,
} from "../../../types/budget-estimate";
import {
  UncataloguedScopePanel,
  type SelectableWorkstream,
} from "./uncatalogued-scope-panel";

/** Used until an estimate exists to inherit its own rate from — matches the server's ContingencyCalculator.DEFAULT_RATE. */
const DEFAULT_CONTINGENCY_RATE_PERCENT = 10;

interface BudgetEstimatePanelProps {
  readonly estimate: BudgetEstimateResponse | null;
  readonly currency: string;
  readonly isLoading: boolean;
  readonly isGenerating: boolean;
  readonly isSaving: boolean;
  readonly isApproving: boolean;
  readonly onGenerate: (contingencyRate: number) => void;
  readonly onSaveLines: (lines: readonly BudgetEstimateLine[]) => void;
  readonly onApprove: () => void;
  /** Omit the built-in heading/description — the caller owns them (e.g. the Concept Approval pipeline step). */
  readonly showHeader?: boolean;
  /** Lanes a one-off service can be assigned to. */
  readonly workstreams?: readonly SelectableWorkstream[];
  readonly onResolveUncatalogued?: (
    itemId: string,
    payload: ResolveUncataloguedPayload,
  ) => void;
  readonly isResolvingUncatalogued?: boolean;
}

const VARIANCE_META: Record<
  BudgetVarianceStatus,
  { readonly label: string; readonly variant: "success" | "info" | "danger" | "secondary" }
> = {
  UNDER: { label: "Under budget", variant: "success" },
  ON_TARGET: { label: "On target", variant: "info" },
  OVER: { label: "Over budget", variant: "danger" },
  NO_BUDGET: { label: "No budget set", variant: "secondary" },
};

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
  showHeader = true,
  workstreams = [],
  onResolveUncatalogued,
  isResolvingUncatalogued = false,
}: BudgetEstimatePanelProps) {
  const [editedAmounts, setEditedAmounts] = useState<Record<number, string>>(
    {},
  );
  // Contingency is mandatory, never zero and never absent — this is the rate
  // (as a whole-number percentage) the planner is choosing for the *next*
  // generate/regenerate. Synced from the estimate's own persisted rate so
  // regenerating without touching the field keeps the prior choice.
  const [contingencyRatePercent, setContingencyRatePercent] = useState(
    DEFAULT_CONTINGENCY_RATE_PERCENT,
  );

  const draft = estimate?.draft ?? null;
  const analysis = estimate?.analysis ?? null;
  const estimateCurrency = draft?.currency ?? analysis?.currency ?? currency;
  const isApproved = estimate?.status === "APPROVED";
  const isDirty = Object.keys(editedAmounts).length > 0;
  // The server refuses to accept an estimate with unresolved scope; disabling
  // the button is the affordance, not the guarantee.
  const unresolvedCount = (draft?.uncatalogued ?? []).filter(
    (item) => item.resolution === "UNRESOLVED",
  ).length;

  useEffect(() => {
    if (estimate?.contingencyRate != null) {
      setContingencyRatePercent(estimate.contingencyRate * 100);
    }
  }, [estimate?.contingencyRate]);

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

  const handleGenerate = () => {
    const rate = contingencyRatePercent / 100;
    onGenerate(Number.isFinite(rate) && rate >= 0 ? rate : DEFAULT_CONTINGENCY_RATE_PERCENT / 100);
  };

  return (
    <section className={showHeader ? "mt-8 space-y-4" : "space-y-4"}>
      {showHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Budget estimate
            </h2>
            <p className="mt-1 text-sm text-ink-4">
              An AI-derived estimate from the confirmed brief — scope,
              location, and attendance — measured against your given budget.
              Advisory: it never changes the total you set. Accept it to
              include it in the Concept approval sent to the client.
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
      ) : null}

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
            onClick={handleGenerate}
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
          <div className="mt-4 flex items-center justify-center gap-3">
            <ContingencyRateField
              value={contingencyRatePercent}
              onChange={setContingencyRatePercent}
            />
            <Button
              variant="primary"
              size="sm"
              disabled={isGenerating}
              onClick={handleGenerate}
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

          {estimate.coverageGaps.length > 0 ? (
            <section className="rounded-lg border border-rule bg-paper-2 p-4">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Icon name="InfoCircle" size={14} />
                Worth checking
              </h3>
              <p className="mt-1 text-xs text-ink-4">
                The brief covers these, and nothing on the estimate answers
                them. That can be correct — the client may be arranging it
                themselves — so this is a question, not a blocker.
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-3">
                {estimate.coverageGaps.map((gap) => (
                  <li key={gap.section}>{gap.question}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {draft.uncatalogued.length > 0 ? (
            <UncataloguedScopePanel
              currency={estimateCurrency}
              isResolving={isResolvingUncatalogued}
              items={draft.uncatalogued}
              // Outstanding scope stays actionable even on an approved
              // estimate. Its money cannot reach the budget until it is
              // decided, so locking it behind approval would strand the spend
              // with no way out but regenerating the whole estimate. Resolving
              // reverts the estimate to DRAFT server-side, which is the honest
              // outcome: an estimate the budget cannot carry is not approved.
              readOnly={onResolveUncatalogued === undefined}
              reopensEstimate={isApproved}
              workstreams={workstreams}
              onResolve={(itemId, payload) =>
                onResolveUncatalogued?.(itemId, payload)
              }
            />
          ) : null}

          {!isApproved ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={isApproving || unresolvedCount > 0}
                onClick={onApprove}
              >
                {isApproving ? "Accepting…" : "Accept estimate"}
              </Button>
              {unresolvedCount > 0 ? (
                <span className="text-xs text-warning">
                  {unresolvedCount} item{unresolvedCount > 1 ? "s" : ""} of scope
                  still need a service before this can be accepted.
                </span>
              ) : null}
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
              <ContingencyRateField
                value={contingencyRatePercent}
                onChange={setContingencyRatePercent}
              />
              <Button
                variant="ghost"
                size="sm"
                disabled={isGenerating}
                onClick={handleGenerate}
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

/**
 * The planner's chosen contingency reserve, as a whole-number percentage of
 * direct costs, for the next generate/regenerate. Contingency itself is
 * mandatory and enforced server-side (see the backend's ContingencyCalculator)
 * — this only lets the planner pick how large a buffer to ask for; it can
 * never be used to remove the reserve.
 */
function ContingencyRateField({
  value,
  onChange,
}: {
  readonly value: number;
  readonly onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 text-xs text-ink-4">
      Contingency
      <Input
        aria-label="Contingency percentage"
        className="h-8 w-16 text-right text-sm"
        inputMode="decimal"
        min={0}
        type="number"
        value={value}
        onChange={(event) => {
          const parsed = Number.parseFloat(event.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
      />
      %
    </label>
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
      <Tile label="Client budget" value={formatCurrency(analysis.givenBudget, currency)} />
      <Tile
        label="Estimated cost"
        value={formatCurrency(analysis.estimatedTotal, currency)}
      />
      <div>
        {/* "Gap", not "variance" — variance is the Coordination ledger's word
            (committed vs allocated); this is feasibility (cost vs client budget). */}
        <p className="text-xs text-ink-5">Gap vs client budget</p>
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
