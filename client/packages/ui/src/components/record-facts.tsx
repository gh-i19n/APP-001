import type { ReactNode } from "react";
import { cn } from "../lib/utils";

interface RecordFactsProperties {
  readonly facts: readonly {
    readonly label: string;
    readonly value: ReactNode;
  }[];
  readonly columns?: 1 | 2 | 3;
  readonly className?: string;
}

/** A quiet, wrapping definition list for supporting facts within a record. */
export function RecordFacts({
  facts,
  columns = 2,
  className,
}: RecordFactsProperties) {
  return (
    <dl
      className={cn(
        "m-0 grid min-w-0 gap-x-6 gap-y-4",
        columns > 1 && "sm:grid-cols-2",
        columns === 3 && "xl:grid-cols-3",
        className,
      )}
    >
      {facts.map((fact) => (
        <div className={cn("min-w-0")} key={fact.label}>
          <dt className={cn("text-xs text-foreground-muted")}>{fact.label}</dt>
          <dd
            className={cn(
              "m-0 mt-1 break-words text-sm font-medium text-foreground",
            )}
          >
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
