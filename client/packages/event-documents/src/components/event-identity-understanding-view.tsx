"use client";

import type { EventIdentity } from "@eventorch/api/contracts/corporate-planning";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { cn } from "@eventorch/ui/lib/utils";
import { formatDateRange } from "@eventorch/ui/lib/utils/date-time";
import { Tag } from "@eventorch/ui/components/tag";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
} from "@eventorch/ui/components/content-panel";

interface EventIdentityUnderstandingViewProperties {
  readonly identity: EventIdentity | null;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Renders the extracted date list as a single human phrase. The extractor emits
 * an array (a multi-day event yields several entries), so consecutive ISO dates
 * collapse into a range and anything free-text passes through untouched.
 */
function formatDates(dates: readonly string[] | null): string | null {
  const captured = (dates ?? []).filter((date) => date.trim() !== "");
  if (captured.length === 0) return null;

  const isoDates = captured.filter((date) => ISO_DATE_PATTERN.test(date));
  if (isoDates.length === 0) return captured.join(", ");

  const sorted = [...isoDates].sort();
  const first = sorted[0];
  const last = sorted.at(-1);
  return first === last
    ? formatDateRange(first, first)
    : formatDateRange(first, last);
}

/**
 * One glanceable fact in the identity grid. `value` is null when the brief
 * never captured it, which the grid surfaces as a warning rather than hiding —
 * a planner needs to see what's missing, not just what's known.
 */
interface IdentityFact {
  readonly label: string;
  readonly value: string | null;
  readonly icon?: AnyIconName;
}

/**
 * Presents the event's identity as a compact summary card: the event name and
 * host organisation lead as the card's headline, and the remaining short facts
 * (dates, duration, sub type, timezone) sit in a dense grid beneath.
 *
 * This replaces the generic ruled field list for this section, which gave six
 * one-line facts a full label row, value row and rule each — a lot of vertical
 * space and reading effort for what is really a glanceable summary.
 */
export function EventIdentityUnderstandingView({
  identity,
}: EventIdentityUnderstandingViewProperties) {
  if (!identity) {
    return (
      <p className="text-sm text-foreground-muted">
        Not captured in the brief.
      </p>
    );
  }

  /*
   * The event sub type is deliberately absent here — it's already shown as the
   * header badge, and repeating it in the grid would pad the card with a fact
   * the reader just read. It falls back into the grid only when the badge
   * can't render it (see `facts` assembly below).
   */
  const facts: readonly IdentityFact[] = [
    { label: "Dates", value: formatDates(identity.dates), icon: "Calendar" },
    { label: "Duration", value: identity.duration, icon: "Clock" },
    { label: "Timezone", value: identity.timezone, icon: "Globe" },
    ...(identity.eventType ? [] : [{ label: "Event sub type", value: null }]),
  ];

  return (
    <ContentPanel className="gap-0 overflow-hidden py-0">
      <ContentPanelHeader className="flex! flex-row flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pb-5 pt-5">
        <div className="min-w-0">
          <p className="m-0 text-balance text-base font-semibold leading-snug tracking-tight text-foreground">
            {identity.eventName ?? "Event name not captured"}
          </p>
          {identity.hostOrganisation ? (
            <p className="m-0 mt-1 text-[13px] leading-normal text-foreground-muted">
              Hosted by {identity.hostOrganisation}
            </p>
          ) : null}
        </div>
        {identity.eventType ? (
          <Tag className="shrink-0 text-foreground-muted" variant="secondary">
            {identity.eventType}
          </Tag>
        ) : null}
      </ContentPanelHeader>
      <ContentPanelBody className="px-5 pb-5 pt-0">
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map((fact) => (
            <div
              className="rounded-md bg-surface-subtle px-3 py-2"
              key={fact.label}
            >
              <dt className="mb-0.5 flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
                {fact.icon ? (
                  <Icon
                    aria-hidden
                    className="shrink-0"
                    name={fact.icon}
                    size={13}
                  />
                ) : null}
                {fact.label}
              </dt>
              <dd
                className={cn(
                  // Indented past the label icon (13px + 6px gap) so the
                  // value shares the label's text edge.
                  fact.icon && "pl-[19px]",
                  fact.value
                    ? "m-0 text-sm font-normal leading-normal text-foreground"
                    : "m-0 text-sm font-normal leading-normal text-warning",
                )}
              >
                {fact.value ?? "Not captured"}
              </dd>
            </div>
          ))}
        </dl>
      </ContentPanelBody>
    </ContentPanel>
  );
}
