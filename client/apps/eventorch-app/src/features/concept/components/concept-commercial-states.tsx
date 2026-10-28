import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { cn } from "@eventorch/ui/lib/utils";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";

/** Mirrors the final authority workspace so loading does not cause a layout jump. */
export function ConceptCommercialLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading budget estimate"
      className={cn("grid gap-6 lg:grid-cols-4")}
    >
      <div
        className={cn(
          "rounded-xl bg-surface p-5 border border-border sm:p-6 lg:col-span-3",
        )}
      >
        <LoadingSkeleton className={cn("h-3 w-32")} />
        <LoadingSkeleton className={cn("mt-4 h-7 w-2/3")} />
        <LoadingSkeleton className={cn("mt-3 h-4 w-full max-w-xl")} />
        <LoadingSkeleton className={cn("mt-8 h-20 w-full")} />
        <LoadingSkeleton className={cn("mt-6 h-10 w-full")} />
        <LoadingSkeleton className={cn("mt-6 h-28 w-full")} />
      </div>
      <div className={cn("rounded-xl bg-surface p-5 border border-border")}>
        <LoadingSkeleton className={cn("h-4 w-36")} />
        <LoadingSkeleton className={cn("mt-5 h-12 w-full")} />
        <LoadingSkeleton className={cn("mt-4 h-12 w-full")} />
        <LoadingSkeleton className={cn("mt-4 h-12 w-full")} />
      </div>
    </div>
  );
}

/** Gives failed commercial reads a persistent explanation and retry path. */
export function ConceptCommercialError({
  onRetry,
}: {
  readonly onRetry: () => void;
}) {
  return (
    <EmptyState
      className={cn("rounded-xl bg-surface border border-border")}
      icon={<Icon name="Warning2" />}
      title="Budget estimate could not be loaded"
      description="The commercial authority is still safe. Retry to reconnect to the latest Concept record."
      actions={
        <ActionButton
          type="button"
          onClick={onRetry}
          size="sm"
          variant="outline"
        >
          Retry
        </ActionButton>
      }
    />
  );
}
