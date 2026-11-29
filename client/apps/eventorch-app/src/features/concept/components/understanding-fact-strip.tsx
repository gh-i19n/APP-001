import type { PlanningSnapshotOverview } from "@eventorch/api/contracts/corporate-planning";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import { formatDateRange } from "@eventorch/ui/lib/utils/date-time";

/**
 * Renders the event category enum constant (e.g. `CORPORATE_EVENT`) as plain
 * language ("Corporate event") — a raw SCREAMING_CASE constant is meaningless
 * to a planner reading the brief.
 */
function formatCategory(category: string): string {
  return category
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (character) => character.toUpperCase());
}

interface UnderstandingFactStripProps {
  readonly overview: PlanningSnapshotOverview;
}

/**
 * The glanceable facts a planner needs before reading the interpreted brief.
 * One quiet metadata band keeps the facts together without turning each value
 * into a card or dividing the document with a stack of ledger rules.
 */
export function UnderstandingFactStrip({
  overview,
}: UnderstandingFactStripProps) {
  const facts: { label: string; value: string; unset: boolean }[] = [
    {
      label: "Event type",
      value: overview.category
        ? formatCategory(overview.category)
        : "Not captured",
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
    <dl
      className={cn(
        "mb-8 grid gap-3 rounded-xl bg-surface-subtle p-4 border border-border sm:grid-cols-2 lg:grid-cols-5",
      )}
    >
      {facts.map((fact) => (
        <div className={cn("min-w-0 px-2 py-1")} key={fact.label}>
          <dt className={cn("mb-1 text-xs font-medium text-foreground-muted")}>
            {fact.label}
          </dt>
          {/* NumericText sets only the digits in mono, so "1,250 on-site"
              keeps "on-site" on the sans stack while the number lines up. */}
          <dd
            className={cn(
              fact.unset
                ? "m-0 text-sm text-warning"
                : "m-0 truncate text-sm font-semibold text-foreground",
            )}
          >
            <NumericText>{fact.value}</NumericText>
          </dd>
        </div>
      ))}
    </dl>
  );
}
