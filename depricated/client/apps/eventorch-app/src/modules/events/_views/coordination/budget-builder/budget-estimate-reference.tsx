"use client";

import Link from "next/link";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import type { BudgetVarianceStatus } from "../../../types/budget-estimate";
import type { ApprovalStatus } from "../../../types/approval";
import { useBudgetEstimate } from "../../../hooks/use-budget-estimate";
import {
  usePendingEstimateImport,
  useSeedBudgetFromEstimate,
} from "../../../hooks/use-budget";
import { useConceptApprovalStatus } from "../../../hooks/use-approvals";

const GAP_META: Record<
  BudgetVarianceStatus,
  { readonly label: string; readonly variant: "success" | "info" | "danger" | "secondary" }
> = {
  UNDER: { label: "Under budget", variant: "success" },
  ON_TARGET: { label: "On target", variant: "info" },
  OVER: { label: "Over budget", variant: "danger" },
  NO_BUDGET: { label: "No budget set", variant: "secondary" },
};

/**
 * Why the estimate can't be imported yet, keyed on the latest concept
 * (EVENT_PLAN) approval status. The import seeds the operational budget — a
 * Coordination act — so it stays locked until the client approves the whole
 * concept. `danger` toned states are an active problem the planner must
 * resolve (rejection / changes requested), not just a pending wait.
 */
function importBlockNote(
  conceptStatus: ApprovalStatus | null,
): { readonly text: string; readonly tone: "muted" | "danger" } {
  switch (conceptStatus) {
    case "REJECTED":
      return {
        text: "Concept rejected — import unlocks after re-approval",
        tone: "danger",
      };
    case "CHANGES_REQUESTED":
      return {
        text: "Concept changes requested — import unlocks after re-approval",
        tone: "danger",
      };
    case "SENT":
      return { text: "Awaiting the client's concept decision", tone: "muted" };
    default:
      return {
        text: "Import unlocks after the client approves the concept",
        tone: "muted",
      };
  }
}

interface BudgetEstimateReferenceProps {
  readonly eventId: string;
  readonly currency: string;
  readonly readOnly: boolean;
}

/**
 * Collapsed Coordination-side reference to the Concept-stage budget estimate.
 * The estimate's full panel (generate/edit/accept) lives on the Concept
 * Approval page — its home stage; here it appears only as a one-line
 * projection plus the import action that seeds budget lines from it.
 */
export function BudgetEstimateReference({
  eventId,
  currency,
  readOnly,
}: BudgetEstimateReferenceProps) {
  const { data: estimate } = useBudgetEstimate(eventId);
  const concept = useConceptApprovalStatus(eventId);
  const seed = useSeedBudgetFromEstimate(eventId);
  // The import is idempotent (it only ever adds refs not present yet), but the
  // button should still say so honestly rather than staying permanently
  // active — a planner shouldn't have to guess whether clicking it again does
  // anything. Called unconditionally (rules of hooks) even before we know
  // whether the button will actually show.
  const pendingImport = usePendingEstimateImport(eventId);

  if (!estimate) return null;

  const analysis = estimate.analysis;
  const estimateCurrency =
    estimate.draft.currency ?? analysis?.currency ?? currency;
  const gap = analysis ? GAP_META[analysis.status] : null;

  // The estimate lives in Concept; importing it into the operational budget is
  // a Coordination act, gated (server-side too) on the client having approved
  // the whole concept. A rejected/pending concept never seeds budget lines.
  const canImport =
    estimate.hasApprovedVersion && concept.approved && !readOnly;
  const blockNote = canImport
    ? null
    : importBlockNote(concept.latest?.status ?? null);

  // Default to "assume there's something to import" until this loads, since
  // that's the safe default (the action itself is a no-op if there truly
  // isn't anything left).
  const hasPending = pendingImport.data?.hasPending ?? true;
  const pendingLineCount = pendingImport.data?.pendingLineCount ?? 0;
  // Scope whose money already came across but whose work has no service yet.
  // Named separately in the label because "Import N new lines" would be a lie —
  // the import creates no line for it, only the missing service.
  const pendingServiceCount = pendingImport.data?.pendingServiceCount ?? 0;
  const importLabel = seed.isPending
    ? "Importing…"
    : !hasPending
      ? "All estimate lines imported"
      : pendingLineCount > 0
        ? `Import ${pendingLineCount} new line${pendingLineCount > 1 ? "s" : ""}`
        : pendingServiceCount > 0
          ? `Add ${pendingServiceCount} missing service${pendingServiceCount > 1 ? "s" : ""}`
          : "Import as budget lines";

  return (
    <div className="mb-4 rounded-lg border border-rule bg-paper-2 px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-ink-5">
          <Icon name="LucideSparkles" size={12} />
          Concept estimate
        </span>
        {analysis?.estimatedTotal != null ? (
          <span className="text-sm text-ink-3">
            Estimated cost{" "}
            <span className="font-medium tabular-nums text-ink">
              {formatCurrency(analysis.estimatedTotal, estimateCurrency)}
            </span>
            {analysis.givenBudget != null ? (
              <>
                {" "}
                vs client budget{" "}
                <span className="font-medium tabular-nums text-ink">
                  {formatCurrency(analysis.givenBudget, estimateCurrency)}
                </span>
              </>
            ) : null}
          </span>
        ) : null}
        {gap ? (
          <Badge className="text-xs" variant={gap.variant}>
            {gap.label}
          </Badge>
        ) : null}
        {estimate.sourceChanged ? (
          <span className="text-xs text-warning">
            Brief changed since generation
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {canImport ? (
            <Button
              disabled={seed.isPending || !hasPending}
              size="sm"
              type="button"
              variant="outline"
              onClick={() => seed.mutate(undefined)}
            >
              <Icon className="mr-1.5" name="Download" size={12} />
              {importLabel}
            </Button>
          ) : blockNote ? (
            <span
              className={cn(
                "flex items-center gap-1 text-xs",
                blockNote.tone === "danger" ? "text-danger" : "text-ink-5",
              )}
            >
              {blockNote.tone === "danger" ? (
                <Icon name="AlertTriangle" size={12} />
              ) : (
                <Icon name="Clock" size={12} />
              )}
              {blockNote.text}
            </span>
          ) : null}
          <Link
            className="text-xs text-accent hover:underline"
            href={`/events/${eventId}/concept/approval`}
          >
            View in Concept
          </Link>
        </div>
      </div>
      {seed.data ? (
        <p className="mt-1.5 text-xs text-ink-4">
          {seed.data.imported} line(s) imported
          {seed.data.skipped > 0
            ? ` · ${seed.data.skipped} already present`
            : ""}
        </p>
      ) : null}
      {seed.isError ? (
        <p className="mt-1.5 text-xs text-danger">
          {seed.error instanceof Error ? seed.error.message : "Import failed."}
        </p>
      ) : null}
    </div>
  );
}
