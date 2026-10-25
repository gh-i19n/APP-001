"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
import { STEP_ORDER, useWizard } from "../context";
import type { WizardStep } from "../types";

// Label + icon shown for each step of the venue-RFP wizard's progress nav.
const STEP_META: Record<WizardStep, { label: string; icon: string }> = {
  requirements: { label: "Requirements", icon: "ClipboardList" },
  candidates: { label: "Venues", icon: "Building2" },
  rfp: { label: "RFP", icon: "FileText" },
  proposals: { label: "Proposals", icon: "MailOpen" },
  decision: { label: "Decision", icon: "CheckCircle2" },
};

// Horizontal step tracker at the top of the venue-RFP wizard. Renders one
// clickable step per stage (requirements -> candidates -> rfp -> proposals ->
// decision); a step is only clickable once `canAdvanceTo` says its
// prerequisites are met, so users can jump back but not skip ahead.
export function WizardProgress() {
  const { state, dispatch, canAdvanceTo } = useWizard();
  const currentIdx = STEP_ORDER.indexOf(state.step);

  return (
    <nav className="flex items-center gap-0">
      {STEP_ORDER.map((step, idx) => {
        const meta = STEP_META[step];
        const isActive = state.step === step;
        const isDone = idx < currentIdx;
        const isReachable = canAdvanceTo(step);

        return (
          <div key={step} className="flex items-center flex-1">
            <ActionButton
              type="button"
              variant="ghost"
              isDisabled={!isReachable}
              ariaLabel={meta.label}
              onClick={() =>
                isReachable && dispatch({ type: "SET_STEP", step })
              }
              className={cn(
                "flex flex-col items-center gap-1 flex-1 h-auto py-2 px-1 rounded-md shadow-none transition-colors",
                isActive && "text-foreground",
                isDone && "text-success",
                !isActive &&
                  !isDone &&
                  isReachable &&
                  "text-foreground-muted hover:text-foreground",
                !isReachable && "text-foreground-muted cursor-not-allowed",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center size-7 rounded-full border transition-colors text-sm font-medium",
                  isActive && "bg-accent text-surface border-accent",
                  isDone && "bg-success text-surface border-success",
                  !isActive && !isDone && "border-border bg-surface-subtle",
                )}
              >
                {isDone ? (
                  <Icon name="Check" size={13} />
                ) : (
                  <Icon
                    name={meta.icon as Parameters<typeof Icon>[0]["name"]}
                    size={13}
                  />
                )}
              </span>
              <span className="text-xs font-medium leading-tight">
                {meta.label}
              </span>
            </ActionButton>

            {idx < STEP_ORDER.length - 1 && (
              <div
                className={cn(
                  "h-px flex-shrink-0 w-4 mx-1",
                  idx < currentIdx ? "bg-success" : "bg-border",
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
