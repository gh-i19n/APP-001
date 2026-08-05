"use client";

import { useState } from "react";
import { AiSuggestionCard } from "@eventorch/ui/components/ai-suggestion-card";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { cn } from "@eventorch/ui/lib/utils";
import {
  useObjectives,
  useObjectivesDraft,
  useApplyObjectivesDraftMutation,
  useDismissObjectivesDraftMutation,
} from "../../hooks/use-corporate-plan";

interface ObjectivesDraftBannerProps {
  readonly planId: string;
  readonly eventId?: string;
  readonly className?: string;
  readonly canEdit?: boolean;
}

/**
 * Shown once the AI has drafted prioritized objectives from a confirmed
 * Brief Understanding. Nothing on the live Objectives table changes until
 * the planner explicitly applies it — see brief-understanding-document.tsx
 * for where the source objectives/KPIs come from.
 */
export function ObjectivesDraftBanner({
  planId,
  eventId,
  className,
  canEdit = true,
}: ObjectivesDraftBannerProps) {
  const draftQuery = useObjectivesDraft(planId);
  const objectivesQuery = useObjectives(planId);
  const applyMutation = useApplyObjectivesDraftMutation(planId, eventId);
  const dismissMutation = useDismissObjectivesDraftMutation(planId);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const draft = draftQuery.data;
  if (!draft || draft.items.length === 0) return null;

  const existingCount = objectivesQuery.data?.length ?? 0;

  function applyNow() {
    applyMutation.mutate(undefined, {
      onSettled: () => setConfirmOpen(false),
    });
  }

  function handleApply() {
    if (existingCount > 0) setConfirmOpen(true);
    else applyNow();
  }

  return (
    <>
      <AiSuggestionCard
        className={cn(className)}
        description="Review the prioritized objectives below, then apply them to your Objectives table."
        isApplying={applyMutation.isPending}
        isDismissing={dismissMutation.isPending}
        actionsEnabled={canEdit}
        items={
          <ul className={cn("space-y-2")}>
            {draft.items.map((item, index) => (
              <li
                className={cn("flex items-start justify-between gap-3 rounded-md border border-border bg-surface px-3 py-2 text-sm")}
                key={index}
              >
                <div className={cn("min-w-0")}>
                  <p className={cn("m-0 text-foreground")}>{item.text}</p>
                  {item.target ? (
                    <p className={cn("m-0 mt-0.5 text-xs text-foreground-muted")}>
                      {item.metric ? `${item.metric}: ` : ""}
                      {item.target}
                    </p>
                  ) : null}
                </div>
                <span className={cn("shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary")}>
                  P{item.priority}
                </span>
              </li>
            ))}
          </ul>
        }
        onApply={handleApply}
        onDismiss={() => dismissMutation.mutate(undefined)}
        title="AI has drafted objectives from the confirmed brief"
      />
      {!canEdit ? (
        <p className={cn("m-0 mt-2 text-xs text-foreground-muted")}>
          These suggestions are visible for review. A Concept governance user must apply or dismiss them.
        </p>
      ) : null}
      <AppDialog
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <MainButton
              onClick={() => setConfirmOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </MainButton>
            <MainButton
              isDisabled={applyMutation.isPending}
              onClick={applyNow}
              type="button"
              variant="primary"
            >
              {applyMutation.isPending ? "Applying…" : "Replace objectives"}
            </MainButton>
          </div>
        }
        onOpenChange={setConfirmOpen}
        open={confirmOpen}
        title="Replace existing objectives?"
      >
        <p className={cn("text-sm text-foreground-muted")}>
          This will replace the {existingCount} objective
          {existingCount === 1 ? "" : "s"} currently in your table with the
          AI-drafted set. This can&apos;t be undone.
        </p>
      </AppDialog>
    </>
  );
}
