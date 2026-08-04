import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";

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
          "rounded-xl bg-surface p-5 shadow-xs sm:p-6 lg:col-span-3",
        )}
      >
        <Skeleton className={cn("h-3 w-32")} />
        <Skeleton className={cn("mt-4 h-7 w-2/3")} />
        <Skeleton className={cn("mt-3 h-4 w-full max-w-xl")} />
        <Skeleton className={cn("mt-8 h-20 w-full")} />
        <Skeleton className={cn("mt-6 h-10 w-full")} />
        <Skeleton className={cn("mt-6 h-28 w-full")} />
      </div>
      <div className={cn("rounded-xl bg-surface p-5 shadow-xs")}>
        <Skeleton className={cn("h-4 w-36")} />
        <Skeleton className={cn("mt-5 h-12 w-full")} />
        <Skeleton className={cn("mt-4 h-12 w-full")} />
        <Skeleton className={cn("mt-4 h-12 w-full")} />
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
    <Empty className={cn("rounded-xl bg-surface shadow-xs")}>
      <EmptyMedia variant="icon">
        <Icon name="AlertCircle" />
      </EmptyMedia>
      <EmptyHeader>
        <EmptyTitle>Budget estimate could not be loaded</EmptyTitle>
        <EmptyDescription>
          The commercial authority is still safe. Retry to reconnect to the
          latest Concept record.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <MainButton onClick={onRetry} size="sm" variant="outline">
          Retry
        </MainButton>
      </EmptyContent>
    </Empty>
  );
}
