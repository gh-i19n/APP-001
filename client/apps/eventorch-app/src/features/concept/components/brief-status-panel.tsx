import type { PlanningSnapshotOverview } from "@eventorch/api/contracts/corporate-planning";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import { formatDateRange } from "@eventorch/ui/lib/utils/date-time";
import type { ReactNode } from "react";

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

/**
 * Turns the raw planning overview into the five glanceable brief facts, each
 * flagged `unset` when the value has not been captured yet so the caller can
 * tint missing facts. Kept here so both this panel and any standalone fact
 * strip build the same list from the same source of truth.
 */
function buildBriefFacts(
  overview: PlanningSnapshotOverview,
): { label: string; value: string; unset: boolean }[] {
  return [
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
}

interface BriefStatusPanelProps {
  readonly status?: ReactNode;
  readonly footer?: ReactNode;
  /**
   * The event overview whose facts fill the lower tier. When absent (snapshot
   * still loading) only the status tier renders.
   */
  readonly overview?: PlanningSnapshotOverview;
}

/**
 * The single reference band at the top of the Brief workspace.
 *
 * This replaces two competing filled cards — a blue status band and a separate
 * grey event-facts strip — that between them pulled the eye away from the
 * chapter list, which is the actual work on this page. Here both live in one
 * quiet surface with a clear hierarchy: the document's live status (status,
 * version, chapter-confirmation progress) reads as the primary tier, and the
 * static event facts sit as a lighter reference tier beneath a hairline. One
 * surface, one glance, then attention moves on to the chapters.
 */
export function BriefStatusPanel({
  overview,
  status,
  footer,
}: BriefStatusPanelProps) {
  const facts = overview ? buildBriefFacts(overview) : [];

  return (
    <section
      aria-label="Brief status"
      className={cn(
        "mt-9 overflow-hidden rounded-xl border border-border p-4 bg-surface",
      )}
    >
      {/* Event facts stay above the tabs; document state belongs with the document. */}
      {facts.length > 0 && (
        <dl
          className={cn("grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-5")}
        >
          {facts.map((fact) => (
            <div
              className={cn("min-w-0 bg-surface-subtle border rounded-xl p-4")}
              key={fact.label}
            >
              <dt className={cn("text-xs text-foreground-muted")}>
                {fact.label}
              </dt>
              <dd
                className={cn(
                  "m-0 mt-0.5 truncate text-sm",
                  fact.unset ? "text-warning" : "font-medium text-foreground",
                )}
              >
                <NumericText>{fact.value}</NumericText>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {footer ? <div className={cn("mt-3")}>{footer}</div> : null}
      {status ? (
        <div className={cn("mt-4 flex justify-end")}>{status}</div>
      ) : null}
    </section>
  );
}
