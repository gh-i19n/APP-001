"use client";

import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import type { ReactNode } from "react";

export type ApprovalStepState = "done" | "active" | "todo";
export type ApprovalStepTone = "ok" | "warn" | "muted";

interface ApprovalPipelineStepProps {
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  readonly title: string;
  readonly subtitle: string;
  readonly statusLabel: string;
  readonly statusTone?: ApprovalStepTone;
  readonly children?: ReactNode;
  readonly id?: string;
  readonly emptyState?: boolean;
  readonly hideStepNumber?: boolean;
  readonly hideStatus?: boolean;
}

const STEP_TONE: Record<ApprovalStepTone, string> = {
  ok: "text-success",
  warn: "text-warning",
  muted: "text-foreground-muted",
};

const DEFAULT_TONE: Record<ApprovalStepState, ApprovalStepTone> = {
  done: "ok",
  active: "warn",
  todo: "muted",
};

/**
 * Presents one governance checkpoint as a persistent decision workspace.
 * Approval work should remain visible rather than hiding the active controls
 * inside an accordion, so every state keeps its evidence and next action in
 * the reading flow.
 */
export function ApprovalPipelineStep({
  stepNumber,
  state,
  title,
  subtitle,
  statusLabel,
  statusTone,
  children,
  id,
  emptyState = false,
  hideStepNumber = false,
  hideStatus = false,
}: ApprovalPipelineStepProps) {
  const tone = statusTone ?? DEFAULT_TONE[state];

  return (
    <section
      className={cn(
        "scroll-mt-24 rounded-xl border border-border p-5 sm:p-6",
        "bg-surface",
        state === "todo" && !emptyState && "opacity-50",
        state === "active" && "ring-1 ring-primary/20",
      )}
      id={id}
    >
      <div
        className={cn(
          "flex items-start gap-3 sm:gap-4",
          emptyState && "flex-col items-center text-center",
        )}
      >
        {!emptyState && !hideStepNumber ? (
          <div
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full bg-surface-subtle text-sm font-semibold text-foreground-muted",
              state === "active" && "bg-primary text-primary-foreground",
              state === "done" && "bg-success-subtle text-success",
            )}
            aria-hidden="true"
          >
            {state === "done" ? (
              <Icon name="TickCircle" size={15} />
            ) : (
              stepNumber
            )}
          </div>
        ) : null}

        <div className={cn("min-w-0 flex-1", emptyState && "w-full")}>
          <div
            className={cn(
              "flex flex-wrap items-start justify-between gap-3",
              emptyState && "justify-center",
            )}
          >
            {!emptyState ? (
              <div>
                <h2
                  className={cn(
                    "m-0 text-base font-medium",
                    state === "todo"
                      ? "text-foreground-muted"
                      : "text-foreground",
                  )}
                >
                  {title}
                </h2>
                {subtitle ? (
                  <p className={cn("m-0 mt-1 text-sm text-foreground-muted")}>
                    {subtitle}
                  </p>
                ) : null}
              </div>
            ) : null}
            {!emptyState && !hideStatus ? (
              <p
                className={cn(
                  "m-0 flex items-center gap-1.5 text-xs font-semibold",
                  STEP_TONE[tone],
                )}
              >
                <span
                  className={cn("size-1.5 rounded-full bg-current")}
                  aria-hidden="true"
                />
                {statusLabel}
              </p>
            ) : null}
          </div>

          {children ? (
            <div className={cn("mt-6", emptyState && "text-center")}>
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
