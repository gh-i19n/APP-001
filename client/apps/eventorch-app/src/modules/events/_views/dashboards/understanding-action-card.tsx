"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useEffect, useState } from "react";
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
  /**
   * Pre-redesign, assumptions/contradictions were their own chapter with a
   * manual "Confirm chapter" button like every other chapter. Now that it's
   * this standalone strip, there's no button left to click — so the moment
   * this card goes all-clear, it confirms that chapter on the planner's
   * behalf instead of leaving the gate permanently unconfirmable.
   */
  readonly onAutoConfirmChapter?: () => void;
  readonly alreadyConfirmed?: boolean;
}

interface ActionRow {
  readonly key: string;
  readonly title: string;
  readonly detail: string | null;
  readonly action: { label: string; onClick: () => void } | null;
}

/**
 * Pulls the one thing demanding attention to the top of the brief. The queue
 * uses the document's horizontal rules instead of a warning card, keeping the
 * action visible without visually overpowering the baseline it protects.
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
  onAutoConfirmChapter,
  alreadyConfirmed,
}: UnderstandingActionCardProps) {
  const allClear =
    assumptionsNeedingReview.length === 0 && contradictions.length === 0;
  const dismissalKey = eventId
    ? `eventorch:brief-review-complete-dismissed:${eventId}`
    : null;
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  // The completion note is a personal UI acknowledgement, so browser storage
  // keeps it dismissed for this event without changing shared brief data.
  useEffect(() => {
    if (!allClear || !dismissalKey) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(window.localStorage.getItem(dismissalKey) === "true");
    } catch {
      setDismissed(false);
    }
  }, [allClear, dismissalKey]);

  // Silently close the gate the moment it goes all-clear — no manual
  // "Confirm chapter" click, since there's no button left to click for it.
  useEffect(() => {
    if (allClear && !alreadyConfirmed) onAutoConfirmChapter?.();
  }, [allClear, alreadyConfirmed, onAutoConfirmChapter]);

  /** Hides the completion note now and on later visits to this event. */
  function dismissCompletionNote() {
    setDismissed(true);
    if (!dismissalKey) return;
    try {
      window.localStorage.setItem(dismissalKey, "true");
    } catch {
      // The note still closes for this visit when storage is unavailable.
    }
  }

  if (allClear) {
    if (dismissed !== false) return null;
    return (
      <InlineNotice className="mb-10 flex items-start gap-3" tone="ok">
        <Icon className="mt-0.5 shrink-0 text-ok" name="CheckCircle2" size={16} />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-semibold text-ok">
            Brief review complete
          </p>
          <p className="m-0 mt-1 text-sm text-ink-3">
            No outstanding assumptions or contradictions.
          </p>
        </div>
        <MainButton
          ariaLabel="Dismiss review complete notice"
          className="shrink-0 p-1 text-ink-4 transition-colors hover:text-ink"
          onClick={dismissCompletionNote}
          size="icon"
          type="button"
          variant="ghost"
        >
          <Icon name="X" size={14} />
        </MainButton>
      </InlineNotice>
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
    <InlineNotice className="mb-10 py-4" tone="warn">
      <div className="mb-2 flex items-start gap-3">
        <Icon
          className="mt-0.5 shrink-0 text-warn"
          name="AlertTriangle"
          size={16}
        />
        <h3 className="m-0 text-sm font-semibold text-ink">
          Needs your confirmation before this can move to Big Idea
        </h3>
      </div>
      <div>
        {rows.map((row, index) => (
          <div
            className={`flex items-center justify-between gap-4 py-2.5 pl-7 ${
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
              <MainButton
                className="shrink-0"
                isDisabled={dismissingContradiction || acknowledgingAssumption}
                onClick={row.action.onClick}
                size="default"
                type="button"
                variant="primary"
              >
                {row.action.label}
              </MainButton>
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
    </InlineNotice>
  );
}
