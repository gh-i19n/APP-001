"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Separator } from "@eventorch/ui/components/separator";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventorchData } from "./shared/design-types";

interface EventPlanningHeroProps {
  readonly data: EventorchData;
  readonly understandingStatus?: string | null;
  readonly onEdit: () => void;
}

interface PlanningFact {
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly label: string;
  readonly value: string;
  readonly detail: string | null;
  readonly missing: boolean;
  readonly alert?: boolean;
}

function computeDayCount(dateRange: string | null): string | null {
  if (!dateRange) return null;
  const dates = dateRange.match(/([A-Z][a-z]+ \d{1,2}, \d{4})/g);
  if (!dates || dates.length < 2) return null;
  const start = new Date(dates[0]);
  const end = new Date(dates[1]);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const days =
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return days > 0 ? `${days} day${days === 1 ? "" : "s"}` : null;
}

function formatDeadline(deadline: string | null): string | null {
  if (!deadline) return null;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${deadline}T00:00:00Z`));
}

function FactCard({ fact }: { readonly fact: PlanningFact }) {
  return (
    <div className="min-w-0 rounded-lg border border-rule bg-eo-card p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span
          className={
            fact.missing
              ? "grid size-8 place-items-center rounded-md bg-warn-tint text-warn"
              : "grid size-8 place-items-center rounded-md bg-accent-tint text-accent"
          }
        >
          <Icon name={fact.icon} size={15} />
        </span>
        {fact.missing ? (
          <span className="text-xs font-medium text-warn">Needs attention</span>
        ) : null}
      </div>
      <div className="text-xs font-medium uppercase tracking-widest text-ink-5">
        {fact.label}
      </div>
      <div
        className={
          fact.alert
            ? "mt-1 truncate text-sm font-semibold text-danger"
            : fact.missing
              ? "mt-1 truncate text-sm font-semibold text-ink-4"
              : "mt-1 truncate text-sm font-semibold text-ink"
        }
        title={fact.value}
      >
        {fact.value}
      </div>
      {fact.detail ? (
        <div className="mt-1 truncate text-xs text-ink-4" title={fact.detail}>
          {fact.detail}
        </div>
      ) : null}
    </div>
  );
}

export function EventPlanningHero({
  data,
  understandingStatus,
  onEdit,
}: EventPlanningHeroProps) {
  const event = data.event;
  const dayCount = computeDayCount(event.dates);
  const deadline = formatDeadline(event.planningDeadline);
  const countdown =
    event.daysToGo === null
      ? "Date pending"
      : event.daysToGo < 0
        ? `${Math.abs(event.daysToGo)} days past`
        : event.daysToGo === 0
          ? "Event day"
          : `${event.daysToGo} days to go`;
  const understandingLabel =
    {
      DRAFT: "Draft",
      UNDER_REVIEW: "Client review",
      CHANGES_REQUESTED: "Changes requested",
      CONFIRMED: "Confirmed",
    }[understandingStatus ?? ""] ?? "Draft";

  const primaryFacts: PlanningFact[] = [
    {
      icon: "Calendar",
      label: "Event window",
      value: event.dates ?? "Dates not set",
      detail: dayCount,
      missing: !event.dates,
      alert: event.isDatePast,
    },
    {
      icon: "MapPin",
      label: "Venue",
      value: event.venue ?? "Venue not captured",
      detail: event.venueAddress,
      missing: !event.venue,
    },
    {
      icon: "Users",
      label: "Audience",
      value:
        event.attendees === null
          ? "Attendance not captured"
          : `${event.attendees.toLocaleString()} attendees`,
      detail: event.corporateClient ?? "Client not captured",
      missing: event.attendees === null,
    },
    {
      icon: "Briefcase",
      label: "Planning budget",
      value: event.budgetLabel ?? "Budget not set",
      detail: event.planningCurrency,
      missing: !event.budgetLabel,
    },
  ];

  return (
    <section className="mb-10 overflow-hidden rounded-xl border border-rule bg-eo-card">
      <div className="grid gap-8 p-5 sm:p-7 lg:grid-cols-3 lg:p-8">
        <div className="min-w-0 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Badge className="px-3 py-1" variant="primaryOutline">
              Event details
            </Badge>
            <span className="font-mono text-xs uppercase tracking-widest text-ink-5">
              {event.code}
            </span>
          </div>
          <h1 className="m-0 max-w-3xl text-balance font-serif text-4xl font-medium leading-tight tracking-tight text-ink lg:text-5xl">
            {event.name}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-serif text-lg italic text-accent">
              {event.classification}
            </span>
            <span className="hidden size-1 rounded-full bg-ink-5 sm:block" />
            <span className="text-sm text-ink-4">
              {event.timezone ?? "Timezone not set"}
            </span>
          </div>
          <p className="mb-0 mt-5 max-w-2xl text-sm leading-relaxed text-ink-3">
            Confirm the event mandate, decision owners, and delivery constraints
            before advancing the creative direction and executable plan.
          </p>
        </div>

        <div className="flex min-w-40 flex-col justify-between gap-5 border-t border-rule pt-5 lg:items-end lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="lg:text-right">
            <div
              className={
                event.isDatePast
                  ? "font-serif text-2xl font-medium text-danger"
                  : "font-serif text-2xl font-medium text-ink"
              }
            >
              {countdown}
            </div>
            <div className="mt-1 text-xs text-ink-4">
              {deadline
                ? `Planning target ${deadline}`
                : "No planning deadline"}
            </div>
          </div>
          <Button onClick={onEdit} size="sm" type="button" variant="outline">
            <Icon name="Pencil" size={13} />
            Edit event details
          </Button>
        </div>
      </div>

      <Separator className="bg-rule" />

      <div className="grid gap-3 bg-paper-2 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        {primaryFacts.map((fact) => (
          <FactCard fact={fact} key={fact.label} />
        ))}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-rule px-5 py-4 text-xs text-ink-4 sm:px-7">
        <span>
          <strong className="font-semibold text-ink-3">
            Understanding of the Brief:
          </strong>{" "}
          {understandingLabel}
        </span>
        <span>
          <strong className="font-semibold text-ink-3">Lead planner:</strong>{" "}
          {event.leadPlannerName ?? "Not assigned"}
        </span>
        <span>
          <strong className="font-semibold text-ink-3">Client:</strong>{" "}
          {event.corporateClient ?? "Not captured"}
        </span>
        <span className="sm:ml-auto">
          <strong className="font-semibold text-ink-3">Created by:</strong>{" "}
          {event.createdByName ?? event.owner}
        </span>
      </div>
    </section>
  );
}
