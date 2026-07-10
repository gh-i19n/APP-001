"use client";

import Link from "next/link";
import { Fragment } from "react";
import { Icon } from "../lib/icons/icon";
import { cn } from "../lib/utils";

export type StageStepperStatus = "complete" | "current" | "ready" | "upcoming";

export interface StageStepperItem {
  readonly id: string;
  readonly number: number;
  readonly label: string;
  readonly status: StageStepperStatus;
  /** Destination when the stage is navigable; null renders a static step. */
  readonly href?: string | null;
}

interface StageStepperProperties {
  readonly items: readonly StageStepperItem[];
  readonly ariaLabel?: string;
  readonly className?: string;
}

const markerClassByStatus: Record<StageStepperStatus, string> = {
  complete: "border-ink bg-ink text-paper",
  current: "border-accent bg-accent text-paper",
  ready: "border-accent bg-accent-tint text-accent",
  upcoming: "border-rule bg-eo-card text-ink-5",
};

const labelClassByStatus: Record<StageStepperStatus, string> = {
  complete: "text-ink-3",
  current: "font-semibold text-ink",
  ready: "font-medium text-accent",
  upcoming: "text-ink-5",
};

function StepContent({ item }: { readonly item: StageStepperItem }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
          markerClassByStatus[item.status],
        )}
      >
        {item.status === "complete" ? (
          <Icon name="Check" size={12} />
        ) : (
          item.number
        )}
      </span>
      <span
        className={cn(
          "truncate text-xs",
          labelClassByStatus[item.status],
          item.status === "current" ? "inline" : "hidden lg:inline",
        )}
      >
        {item.label}
      </span>
    </>
  );
}

/**
 * Numbered lifecycle stepper. Purely presentational: pass stage items with a
 * status and optional destination; the caller owns stage semantics.
 */
export function StageStepper({
  items,
  ariaLabel = "Lifecycle stages",
  className,
}: StageStepperProperties) {
  return (
    <nav aria-label={ariaLabel} className={cn("min-w-0", className)}>
      <ol className="m-0 flex min-w-0 list-none items-center gap-1 p-0">
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 ? (
              <li aria-hidden className="h-px w-3 shrink-0 bg-rule" />
            ) : null}
            <li className="min-w-0">
              {item.href ? (
                <Link
                  aria-current={item.status === "current" ? "step" : undefined}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-eo-card"
                  href={item.href}
                  title={item.label}
                >
                  <StepContent item={item} />
                </Link>
              ) : (
                <span
                  aria-current={item.status === "current" ? "step" : undefined}
                  className="inline-flex min-w-0 items-center gap-1.5 px-1 py-0.5"
                  title={item.label}
                >
                  <StepContent item={item} />
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
