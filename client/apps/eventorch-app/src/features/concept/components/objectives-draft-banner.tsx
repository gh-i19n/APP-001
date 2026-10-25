"use client";

import {
  ObjectiveRow,
  ObjectiveRowList,
} from "@/features/concept/components/objective-row";
import {
  useApplyObjectivesDraftMutation,
  useDismissObjectivesDraftMutation,
  useObjectives,
  useObjectivesDraft,
} from "@/features/concept/hooks/use-planning";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AiSuggestionCard } from "@eventorch/ui/components/ai-suggestion-card";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";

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
          // The draft objectives use the same quiet divided rows as the
          // applied Objectives list (ObjectiveRow), so a suggestion and the
          // real thing it becomes look identical — no boxed cards or
          // width-stealing right-pinned badges in the narrow rail.
          <ObjectiveRowList>
            {draft.items.map((item, index) => (
              <ObjectiveRow
                key={index}
                measurementMethod={item.measurementMethod}
                metric={item.metric}
                priority={item.priority}
                target={item.target}
                text={item.text}
              />
            ))}
          </ObjectiveRowList>
        }
        onApply={handleApply}
        onDismiss={() => dismissMutation.mutate(undefined)}
        title="AI has drafted objectives from the confirmed brief"
      />
      {!canEdit ? (
        <p className={cn("m-0 mt-2 text-xs text-foreground-muted")}>
          These suggestions are visible for review. A Concept governance user
          must apply or dismiss them.
        </p>
      ) : null}
      <AppDialog
        footer={
          <div className={cn("flex justify-end gap-2")}>
            <ActionButton
              onClick={() => setConfirmOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </ActionButton>
            <ActionButton
              isDisabled={applyMutation.isPending}
              onClick={applyNow}
              type="button"
              variant="primary"
            >
              {applyMutation.isPending ? "Applying…" : "Replace objectives"}
            </ActionButton>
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
