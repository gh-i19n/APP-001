import { formatCurrency, formatDateRange } from "@eventorch/ui/lib/utils";
import type { PlanningSnapshotOverview } from "../../types/corporate-planning";

interface UnderstandingFactStripProps {
  readonly overview: PlanningSnapshotOverview;
}

/**
 * The glanceable facts a planner needs before reading the interpreted brief.
 * A ruled definition list keeps these facts together without turning each
 * value into a dashboard card.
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
    <dl className="mb-10 grid border-y border-rule sm:grid-cols-2 lg:grid-cols-5">
      {facts.map((fact) => (
        <div
          className="border-b border-rule py-4 sm:odd:pr-6 sm:even:pl-6 sm:last:col-span-2 lg:col-span-1 lg:border-b-0 lg:border-l lg:px-5 lg:first:border-l-0 lg:first:pl-0 lg:last:col-span-1"
          key={fact.label}
        >
          <dt className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-4">
            {fact.label}
          </dt>
          <dd
            className={
              fact.unset
                ? "m-0 text-sm text-warning"
                : "m-0 text-base font-medium text-ink"
            }
          >
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
