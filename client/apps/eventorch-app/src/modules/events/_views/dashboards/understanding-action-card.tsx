"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import type { AssumptionEntry } from "./assumption-review-list";
import {
  contradictionSummary,
  isBriefDriftContradiction,
  type ContradictionEntry,
} from "./brief-understanding-contradiction";

interface UnderstandingActionCardProps {
  readonly assumptionsNeedingReview: readonly AssumptionEntry[];
  readonly contradictions: readonly ContradictionEntry[];
  readonly onAcknowledgeAssumption?: (entry: AssumptionEntry) => void;
  readonly acknowledgingAssumption?: boolean;
  readonly onDismissContradiction?: (entry: ContradictionEntry) => void;
  readonly dismissingContradiction?: boolean;
  /** True when at least one contradiction is tied to a re-uploaded brief and must be resolved via Open Questions rather than dismissed inline. */
  readonly hasRemainingBriefDriftContradiction?: boolean;
  readonly eventId?: string;
  readonly clarificationQuestionsContent?: React.ReactNode;
}

interface ActionRow {
  readonly key: string;
  readonly title: string;
  readonly detail: string | null;
  readonly action: { label: string; onClick: () => void } | null;
}

/**
 * The one thing demanding action right now, pulled to the top of the page —
 * mirrors templates/concept-brief-understanding.html's action-card exactly:
 * a flat list of rows sharing one hairline divider (no per-row boxes), not
 * the boxed-card look AssumptionList/ContradictionList use elsewhere. This
 * is the only place assumptions and contradictions are reviewed; there is
 * no separate "What still requires confirmation" chapter further down.
 */
export function UnderstandingActionCard({
  assumptionsNeedingReview,
  contradictions,
  onAcknowledgeAssumption,
  acknowledgingAssumption,
  onDismissContradiction,
  dismissingContradiction,
  hasRemainingBriefDriftContradiction,
  eventId,
  clarificationQuestionsContent,
}: UnderstandingActionCardProps) {
  const allClear =
    assumptionsNeedingReview.length === 0 && contradictions.length === 0;

  if (allClear) {
    return (
      <div className="mb-8 flex items-center gap-2 rounded-lg border border-ok/30 bg-ok-tint px-6 py-4">
        <Icon className="text-ok" name="CheckCircle2" size={16} />
        <p className="m-0 text-sm text-ok">
          Nothing outstanding — all assumptions and contradictions have been
          reviewed.
        </p>
      </div>
    );
  }

  const rows: ActionRow[] = [
    ...contradictions.map((entry, index) => ({
      key: `contradiction-${index}`,
      title: contradictionSummary(entry),
      detail: null,
      action:
        !isBriefDriftContradiction(entry) && onDismissContradiction
          ? {
              label: "Resolved",
              onClick: () => onDismissContradiction(entry),
            }
          : null,
    })),
    ...assumptionsNeedingReview.map((entry, index) => ({
      key: `assumption-${index}`,
      title: entry.assumption,
      detail: entry.basis,
      action: onAcknowledgeAssumption
        ? {
            label: "Acknowledge",
            onClick: () => onAcknowledgeAssumption(entry),
          }
        : null,
    })),
  ];

  return (
    <div className="mb-8 rounded-lg border border-warn bg-warn-tint px-6 py-5">
      <h3 className="mb-1 flex items-center gap-2 text-base font-semibold text-ink">
        <Icon className="text-warn" name="AlertTriangle" size={16} />
        Needs your confirmation before this can move to Big Idea
      </h3>
      <div>
        {rows.map((row, index) => (
          <div
            className={`flex items-center justify-between gap-4 py-2.5 ${
              index > 0 ? "border-t border-warn/25" : ""
            }`}
            key={row.key}
          >
            <div className="min-w-0 text-sm text-ink">
              {row.title}
              {row.detail ? (
                <span className="block text-xs text-ink-4">
                  {row.detail}
                </span>
              ) : null}
            </div>
            {row.action ? (
              <Button
                className="shrink-0"
                disabled={dismissingContradiction || acknowledgingAssumption}
                onClick={row.action.onClick}
                size="sm"
                type="button"
                variant="outline"
              >
                {row.action.label}
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      {eventId && hasRemainingBriefDriftContradiction ? (
        <p className="m-0 mt-2 text-sm text-ink-4">
          Contradictions tied to a brief change are resolved in{" "}
          <Link
            className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
            href={`/events/${eventId}/concept/open-questions`}
          >
            Open Questions
            <Icon name="ChevronRight" size={12} />
          </Link>
        </p>
      ) : null}
      {clarificationQuestionsContent ? (
        <div className="mt-4 border-t border-warn/25 pt-4">
          {clarificationQuestionsContent}
        </div>
      ) : null}
    </div>
  );
}
