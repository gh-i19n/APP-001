"use client";
import { useRegenerateBigIdeaSectionMutation } from "@/features/concept/hooks/use-planning";
import type { BigIdeaRegenerationProperties } from "@eventorch/event-documents/big-idea-document";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { cn } from "@eventorch/ui/lib/utils";
export function BigIdeaRegenerationSection({
  planId,
  sectionKey,
  regenerationDisabled,
  children,
}: BigIdeaRegenerationProperties) {
  const regenMutation = useRegenerateBigIdeaSectionMutation(planId);
  const isPending = regenMutation.isPending;
  const isError = regenMutation.isError;
  const readOnly = false;
  return (
    <div className={cn(isPending && "pointer-events-none opacity-50")}>
      {children}
      {sectionKey && planId && !readOnly && (
        <div className={cn("mt-5 flex justify-end")}>
          <ActionButton
            type="button"
            variant="ghost"
            size="sm"
            isDisabled={isPending || regenerationDisabled}
            onClick={() => regenMutation.mutate(sectionKey)}
            className={cn(
              "rounded-md text-xs font-medium shadow-none",
              isPending || regenerationDisabled
                ? "cursor-not-allowed text-foreground-muted"
                : isError
                  ? "text-danger hover:bg-danger/8"
                  : "text-foreground-muted hover:bg-surface-hover hover:text-foreground",
            )}
          >
            {isPending ? (
              <span
                className={cn(
                  "inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin",
                )}
              />
            ) : isError ? (
              <Icon name="Danger" size={12} />
            ) : (
              <Icon name="Refresh" size={12} />
            )}
            {isPending
              ? "Regenerating…"
              : isError
                ? "Failed — retry"
                : "Regenerate section"}
          </ActionButton>
        </div>
      )}
    </div>
  );
}
