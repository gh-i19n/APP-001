"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { useState, type ReactNode } from "react";

export type ApprovalStepState = "done" | "active" | "todo";
/** Semantic tone for the status pill — independent of step position, since an active step's real status (e.g. "Edited draft") isn't always a warning. */
export type ApprovalStepTone = "ok" | "warn" | "muted";

interface ApprovalPipelineStepProps {
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  readonly title: string;
  readonly subtitle: string;
  readonly statusLabel: string;
  readonly statusTone?: ApprovalStepTone;
  /** Only rendered when `state` is "active" — matches the mockup's collapse-others behavior. */
  readonly children?: ReactNode;
}

const STEP_MARKER_CLASS: Record<ApprovalStepState, string> = {
  done: "border-ok bg-ok text-paper",
  active: "border-accent bg-accent text-accent-ink",
  todo: "border-rule bg-paper-2 text-ink-4",
};

const STATUS_PILL_CLASS: Record<ApprovalStepTone, string> = {
  ok: "bg-ok-tint text-ok",
  warn: "bg-warn-tint text-warn",
  muted: "bg-paper-2 text-ink-4",
};

const DEFAULT_TONE_FOR_STATE: Record<ApprovalStepState, ApprovalStepTone> = {
  done: "ok",
  active: "warn",
  todo: "muted",
};

/**
 * One consistent container for every Concept Approval checkpoint (Budget
 * estimate, Internal review, Client approval) — replaces three previously
 * unrelated section styles with a single numbered-pipeline idiom. The active
 * step auto-expands with its action; done/todo steps collapse to a one-line
 * summary but stay clickable — a done step (e.g. an accepted budget
 * estimate) still has real content the planner needs to be able to look
 * back at, not just a status pill.
 */
export function ApprovalPipelineStep({
  stepNumber,
  state,
  title,
  subtitle,
  statusLabel,
  statusTone,
  children,
}: ApprovalPipelineStepProps) {
  const tone = statusTone ?? DEFAULT_TONE_FOR_STATE[state];
  const [expanded, setExpanded] = useState(state === "active");
  const isOpen = state === "active" || expanded;
  const canToggle = state !== "active" && Boolean(children);

  return (
    <div className="mb-3 overflow-hidden rounded-lg border border-rule bg-card">
      <MainButton
        className={`h-auto w-full items-center justify-between gap-4 rounded-none bg-transparent px-4.5 py-4 text-left hover:bg-transparent ${canToggle ? "cursor-pointer transition-colors hover:bg-paper-2" : "cursor-default"}`}
        aria-expanded={isOpen}
        isDisabled={!canToggle}
        onClick={() => canToggle && setExpanded((current) => !current)}
        type="button"
        variant="ghost"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold ${STEP_MARKER_CLASS[state]}`}
          >
            {state === "done" ? <Icon name="Check" size={13} /> : stepNumber}
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink">{title}</div>
            <div className="mt-px text-xs text-ink-4">{subtitle}</div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_PILL_CLASS[tone]}`}
          >
            {statusLabel}
          </span>
          {canToggle ? (
            <Icon
              className="text-ink-4"
              name={isOpen ? "ChevronUp" : "ChevronRight"}
              size={14}
            />
          ) : null}
        </div>
      </MainButton>
      {isOpen && children ? (
        <div className="border-t border-rule px-4.5 pb-4.5 pt-4">
          {children}
        </div>
      ) : null}
    </div>
  );
}
