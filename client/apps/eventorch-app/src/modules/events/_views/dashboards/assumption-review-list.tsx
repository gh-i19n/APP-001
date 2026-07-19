"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";

export interface AssumptionEntry {
  readonly assumption: string;
  readonly basis: string | null;
  readonly needsReview: boolean;
}

/**
 * Assumptions are advisory notes the AI surfaced — there is nothing to
 * "resolve" the way a contradiction or clarification question is resolved,
 * only to acknowledge as reviewed. Acknowledging clears needsReview but keeps
 * the assumption itself, since it remains valid documented context.
 */
export function AssumptionList({
  assumptions,
  onAcknowledge,
  acknowledging = false,
}: {
  readonly assumptions: readonly AssumptionEntry[];
  readonly onAcknowledge?: (entry: AssumptionEntry) => void;
  readonly acknowledging?: boolean;
}) {
  if (assumptions.length === 0) {
    return <p className="text-sm text-ink-4">No assumptions recorded.</p>;
  }
  return (
    <div className="space-y-3">
      {assumptions.map((item, index) => (
        <div
          className="flex items-start justify-between gap-3 rounded-md border border-rule bg-paper px-3 py-2.5"
          key={index}
        >
          <div className="min-w-0">
            <p className="m-0 text-sm leading-relaxed text-ink">
              {item.assumption}
            </p>
            {item.basis ? (
              <p className="m-0 mt-1 text-xs text-ink-4">{item.basis}</p>
            ) : null}
          </div>
          {item.needsReview ? (
            onAcknowledge ? (
              <Button
                className="shrink-0"
                disabled={acknowledging}
                onClick={() => onAcknowledge(item)}
                size="sm"
                type="button"
                variant="outline"
              >
                <Icon className="mr-1.5" name="Check" size={12} />
                Acknowledge
              </Button>
            ) : (
              <span className="shrink-0 rounded bg-amber-500/10 px-1.5 py-0.5 text-xs font-medium text-amber-700">
                Needs review
              </span>
            )
          ) : (
            <span className="shrink-0 whitespace-nowrap text-xs text-ink-5">
              <Icon className="mr-1 inline text-ok" name="Check" size={12} />
              Reviewed
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
