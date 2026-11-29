"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";

interface CoordinationEntryPromptProps {
  /** Whether the prompt is showing. Owned by the caller so it can be dismissed. */
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Runs the Master Plan generation the planner came here to do. */
  readonly onGenerate: () => void;
  readonly isGenerating: boolean;
  /** Budget page for this event — the other honest thing to do from here. */
  readonly budgetHref: string;
  /**
   * False when the client has not approved the concept yet, in which case
   * generating is not possible and the prompt says so instead of offering it.
   */
  readonly canGenerate: boolean;
}

/**
 * Shown on arriving at Coordination when the Master Plan has no delivery lanes.
 *
 * <p>This exists to remove an ordering conflict rather than to decorate the
 * page. Plan generation reads the budget lines to decide which services exist,
 * so a planner who generated lanes before the budget arrived got a materially
 * different plan from one who generated after — same event, same inputs,
 * different result depending on the order two buttons were pressed. The
 * estimate now imports itself when Concept is marked ready, so by the time
 * anyone reaches this screen the money is already in place and generating is
 * unambiguously the right next step. The prompt says so.
 *
 * <p>Dismissible on purpose. It is a signpost, not a gate — a planner who came
 * to Coordination to read the budget, check a vendor, or look at anything other
 * than the Master Plan should not have to generate a plan to get past a modal.
 * The same two actions stay on the page behind it.
 */
export function CoordinationEntryPrompt({
  open,
  onOpenChange,
  onGenerate,
  isGenerating,
  budgetHref,
  canGenerate,
}: CoordinationEntryPromptProps) {
  return (
    <AppDialog
      open={open}
      title="No delivery lanes yet"
      onOpenChange={onOpenChange}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ActionButton
            type="button"
            href={budgetHref}
            size="sm"
            variant="outline"
          >
            See budget analysis
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={!canGenerate || isGenerating}
            isLoading={isGenerating}
            size="sm"
            variant="primary"
            onClick={onGenerate}
          >
            {isGenerating ? "Generating…" : "Generate workstreams"}
          </ActionButton>
        </div>
      }
    >
      <div className="flex gap-3">
        <Icon
          className="mt-0.5 shrink-0 text-primary"
          name="ClipboardText"
          size={16}
        />
        <div className="space-y-2 text-sm leading-relaxed text-foreground-muted">
          {canGenerate ? (
            <>
              <p>
                This event has no workstreams yet, so there is nothing here to
                assign work to.
              </p>
              <p>
                The approved estimate has already been imported into the budget,
                and generating reads those figures to decide which services the
                event needs — so the budget is worth a look first if you want to
                change anything before it shapes the plan.
              </p>
            </>
          ) : (
            <p>
              The client needs to approve the event concept before the Master
              Plan can be generated. The budget is available to review in the
              meantime.
            </p>
          )}
        </div>
      </div>
    </AppDialog>
  );
}
