import { Skeleton } from "../primitives/skeleton";

/** A shared loading surface keeps layout stable while announcing the pending state. */
export function LoadingPlaceholder({
  label = "Loading workspace",
}: {
  readonly label?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className="flex flex-col gap-5 p-6"
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
