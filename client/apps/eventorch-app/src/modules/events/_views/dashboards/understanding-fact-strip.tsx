import { formatCurrency, formatDateRange } from "@eventorch/ui/lib/utils";
import type { PlanningSnapshotOverview } from "../../types/corporate-planning";

interface UnderstandingFactStripProps {
  readonly overview: PlanningSnapshotOverview;
}

/**
 * The glanceable facts a planner actually needs from the Brief
 * Understanding, up top — mirrors templates/concept-brief-understanding.html.
 * Event identity (name/dates/budget as a card) already lives in the header
 * and Events table; this strip is a summary read of the document itself,
 * not a duplicate event-details block.
 */
export function UnderstandingFactStrip({
  overview,
}: UnderstandingFactStripProps) {
  const facts: { label: string; value: string; unset: boolean }[] = [
    {
      label: "Event type",
      value: overview.category || "Not captured",
      unset: !overview.category,
    },
    {
      label: "Audience",
      value:
        overview.attendeeCount === null
          ? "Not captured"
          : `${overview.attendeeCount.toLocaleString()} on-site`,
      unset: overview.attendeeCount === null,
    },
    {
      label: "Budget",
      value:
        overview.planningBudget !== null
          ? formatCurrency(
              overview.planningBudget,
              overview.planningCurrency ?? "USD",
            )
          : "Not captured",
      unset: overview.planningBudget === null,
    },
    {
      label: "Venue",
      value: overview.venueName ?? "Not captured",
      unset: !overview.venueName,
    },
    {
      label: "Event date",
      value: overview.startDate
        ? formatDateRange(overview.startDate, overview.endDate)
        : "Not captured",
      unset: !overview.startDate,
    },
  ];

  return (
    <div className="mb-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-5">
      {facts.map((fact) => (
        <div className="bg-eo-card p-4" key={fact.label}>
          <div className="mb-1 text-xs uppercase tracking-wide text-ink-4">
            {fact.label}
          </div>
          <div
            className={
              fact.unset
                ? "text-sm font-normal text-warn"
                : "text-lg font-medium text-ink"
            }
          >
            {fact.value}
          </div>
        </div>
      ))}
    </div>
  );
}
