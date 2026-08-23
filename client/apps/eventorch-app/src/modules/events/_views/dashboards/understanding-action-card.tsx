"use client";

import { cn } from "@eventorch/ui/lib/utils";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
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
      <InlineNotice className={cn("mb-10 flex items-start gap-3")} tone="ok">
        <Icon
          className={cn("mt-0.5 shrink-0 text-success")}
          name="TickCircle"
          size={16}
        />
        <div className={cn("min-w-0 flex-1")}>
          <p className={cn("m-0 text-sm font-semibold text-success")}>
            Brief review complete
          </p>
          <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
            No outstanding assumptions or contradictions.
          </p>
        </div>
        <MainButton
          ariaLabel="Dismiss review complete notice"
          className={cn(
            "shrink-0 p-1 text-foreground-muted transition-colors hover:text-foreground",
          )}
          onClick={dismissCompletionNote}
          size="icon"
          type="button"
          variant="ghost"
        >
          <Icon name="CloseCircle" size={14} />
        </MainButton>
      </InlineNotice>
    );
  }

  const briefQuestions = contradictions.filter(isBriefDriftContradiction);
  const rows: ActionRow[] = [
    ...contradictions
      .filter((entry) => !isBriefDriftContradiction(entry))
      .map((entry, index) => ({
        key: `contradiction-${index}`,
        title: contradictionSummary(entry),
        detail: null,
        action: onDismissContradiction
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
    <div className={cn("mb-10 space-y-4")}>
      {eventId &&
      hasRemainingBriefDriftContradiction &&
      briefQuestions.length > 0 ? (
        <InlineNotice
          icon={<Icon name="User" size={14} />}
          title={`${briefQuestions.length} brief question${briefQuestions.length === 1 ? "" : "s"} need attention`}
          tone="warn"
        >
          <InlineNoticeDescription className={cn("mt-1")}>
            Resolve and assign these questions in{" "}
            <Link
              className={cn(
                "font-medium text-warning underline-offset-4 hover:underline",
              )}
              href={`/events/${eventId}/concept/open-questions`}
            >
              Open Questions
            </Link>{" "}
            before the Brief can move to Big Idea.
          </InlineNoticeDescription>
        </InlineNotice>
      ) : null}

      {rows.length > 0 ? (
        <InlineNotice className={cn("py-4")} tone="warn">
          <div className={cn("mb-2 flex items-start gap-3")}>
            <Icon
              className={cn("mt-0.5 shrink-0 text-warning")}
              name="Danger"
              size={16}
            />
            <h3 className={cn("m-0 text-sm font-semibold text-foreground")}>
              Needs your confirmation before this can move to Big Idea
            </h3>
          </div>
          <div>
            {rows.map((row, index) => (
              <div
                className={cn(
                  "flex items-center justify-between gap-4 py-2.5 pl-7",
                  index > 0 && "border-t border-warning/25",
                )}
                key={row.key}
              >
                <div className={cn("min-w-0 text-sm text-foreground")}>
                  {row.title}
                  {row.detail ? (
                    <span className={cn("block text-xs text-foreground-muted")}>
                      {row.detail}
                    </span>
                  ) : null}
                </div>
                {row.action ? (
                  <MainButton
                    className={cn("shrink-0")}
                    isDisabled={
                      dismissingContradiction || acknowledgingAssumption
                    }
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
        </InlineNotice>
      ) : null}

      {clarificationQuestionsContent ? clarificationQuestionsContent : null}
    </div>
  );
}
