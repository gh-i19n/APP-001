"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { DesignShell } from "./shared/design-shell";
import type { EventorchData } from "./shared/design-types";
import { toneClass } from "./shared/design-utils";
import { isApprovedPlanStatus } from "./plan-dashboard-helpers";
import { useState } from "react";
import {
  useApprovePlanMutation,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { EditEventForm } from "../catalog/edit-event-form";
import { ObjectivesEditor } from "./objectives-editor";
import { AudienceEditor } from "./audience-editor";

function Section({
  children,
  num,
  title,
}: {
  readonly children: React.ReactNode;
  readonly num: string;
  readonly title: string;
}) {
  return (
    <section className="mt-[52px] first:mt-0">
      <div className="grid grid-cols-[56px_minmax(0,1fr)] gap-[18px] mb-[18px] items-baseline">
        <span className="font-mono text-[11px] tracking-[0.12em] text-accent pt-2">
          {num}
        </span>
        <h2 className="font-serif text-[28px] font-medium tracking-[-0.01em] text-ink m-0">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function computeDayCount(dateRange: string | null): string | null {
  if (!dateRange) return null;
  const dates = dateRange.match(/([A-Z][a-z]+ \d{1,2}, \d{4})/g);
  if (!dates || dates.length < 2) return null;
  const start = new Date(dates[0]);
  const end = new Date(dates[1]);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  const days =
    Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return days > 0 ? `${days} day${days > 1 ? "s" : ""}` : null;
}

type MetaItem = {
  readonly label: string;
  readonly value: string;
  readonly sub: string | null;
  readonly isPast: boolean;
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly missing: boolean;
};

function EventMeta({ data }: { readonly data: EventorchData }) {
  const dayCount = computeDayCount(data.event.dates);
  const formatDeadline = (d: string | null) => {
    if (!d) return null;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(d + "T00:00:00Z"));
  };
  const deadlineStr = formatDeadline(data.event.planningDeadline);

  const meta: MetaItem[] = [
    {
      icon: "Buildings",
      label: "Venue",
      value: data.event.venue ?? "Not captured",
      sub: data.event.venue ? (data.event.venueAddress ?? null) : null,
      isPast: false,
      missing: !data.event.venue,
    },
    {
      icon: "Calendar",
      label: "Dates",
      value: data.event.dates ?? "Not set",
      sub: dayCount,
      isPast: data.event.isDatePast,
      missing: !data.event.dates,
    },
    {
      icon: "People",
      label: "Audience",
      value:
        data.event.attendees !== null
          ? `${data.event.attendees} attendees`
          : "Not captured",
      sub: null,
      isPast: false,
      missing: data.event.attendees === null,
    },
    {
      icon: "WalletMoney",
      label: "Budget",
      value: data.event.budgetLabel ?? "Not set",
      sub: data.event.budgetLabel ? "Planning budget" : null,
      isPast: false,
      missing: !data.event.budgetLabel,
    },
    {
      icon: "Clock",
      label: "Timezone",
      value: data.event.timezone ?? "Not set",
      sub: null,
      isPast: false,
      missing: !data.event.timezone,
    },
    {
      icon: "Briefcase",
      label: "Client",
      value: data.event.corporateClient ?? "Not captured",
      sub: null,
      isPast: false,
      missing: !data.event.corporateClient,
    },
    {
      icon: "Profile",
      label: "Lead planner",
      value: data.event.leadPlannerName ?? "Not assigned",
      sub: null,
      isPast: false,
      missing: !data.event.leadPlannerName,
    },
    {
      icon: "Calendar2",
      label: "Planning deadline",
      value: deadlineStr ?? "No deadline",
      sub: deadlineStr ? "Target completion" : null,
      isPast: false,
      missing: !deadlineStr,
    },
  ];

  return (
    <div className="rounded-xl bg-inverse-surface mb-10 overflow-hidden">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {meta.map((item) => (
          <div
            key={item.label}
            className="flex items-start gap-3 border-b border-white/10 px-4 py-4 last:border-b-0 sm:px-6 lg:border-b-0 lg:px-8 lg:py-6"
          >
            <div
              className={`shrink-0 grid place-items-center w-7 h-7 rounded-md mt-0.5 ${item.missing ? "bg-white/8 text-inverse-muted" : "bg-white/15 text-inverse-ink"}`}
            >
              <Icon name={item.icon} size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-inverse-muted text-[10px] font-medium tracking-[0.12em] uppercase mb-1">
                {item.label}
              </div>
              <div
                className={`text-sm font-medium truncate leading-snug ${item.isPast ? "text-danger" : item.missing ? "text-inverse-muted" : "text-inverse-ink"}`}
              >
                {item.value}
                {item.isPast ? (
                  <span className="ml-1.5 text-[10px] font-medium bg-danger/20 text-danger px-1.5 py-0.5 rounded-full align-middle">
                    Past
                  </span>
                ) : null}
              </div>
              {item.sub ? (
                <div className="text-inverse-muted text-xs mt-0.5 truncate">
                  {item.sub}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
const STATUS_ORDER: Record<string, number> = {
  risk: 0,
  warn: 1,
  ok: 2,
  info: 3,
  accent: 4,
};
const VISIBLE_DEFAULT = 6;

function Workstreams({
  data,
  onSelect,
}: {
  readonly data: EventorchData;
  readonly onSelect: (id: string | null) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (data.workstreams.length === 0) {
    return (
      <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
        No workstreams are present in the server snapshot.
      </p>
    );
  }

  const sorted = [...data.workstreams].sort(
    (a, b) => (STATUS_ORDER[a.status] ?? 5) - (STATUS_ORDER[b.status] ?? 5),
  );
  const visible = showAll ? sorted : sorted.slice(0, VISIBLE_DEFAULT);
  const hiddenCount = sorted.length - VISIBLE_DEFAULT;

  const actionCount = data.workstreams.filter(
    (w) => w.status === "risk",
  ).length;
  const warnCount = data.workstreams.filter((w) => w.status === "warn").length;
  const okCount = data.workstreams.filter((w) => w.status === "ok").length;

  return (
    <div>
      {/* Status summary — instant situational awareness */}
      <div className="flex flex-wrap gap-2 mb-4">
        {actionCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-risk-tint text-risk border border-risk/20">
            <span className="w-[5px] h-[5px] rounded-full bg-risk flex-shrink-0" />
            {actionCount} unscoped
          </span>
        ) : null}
        {warnCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-warn-tint text-warn border border-warn/20">
            <span className="w-[5px] h-[5px] rounded-full bg-warn flex-shrink-0" />
            {warnCount} in progress
          </span>
        ) : null}
        {okCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-ok-tint text-ok border border-ok/20">
            <span className="w-[5px] h-[5px] rounded-full bg-ok flex-shrink-0" />
            {okCount} on track
          </span>
        ) : null}
      </div>

      {/* Compact 2-col grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {visible.map((workstream) => {
          const isSelected = selectedId === workstream.id;
          return (
            <div
              key={workstream.id}
              className={`group cursor-pointer rounded-lg border p-3 transition-colors ${
                isSelected
                  ? "border-accent/40 bg-accent-tint/20"
                  : "border-rule bg-eo-card hover:bg-paper-2 hover:border-ink-5/30"
              }`}
              onClick={() => {
                const nextId = isSelected ? null : workstream.id;
                setSelectedId(nextId);
                onSelect(nextId);
              }}
            >
              <div className="flex items-start justify-between gap-1.5 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`flex-shrink-0 w-[6px] h-[6px] rounded-full mt-[2px] ${toneClass(workstream.status)}`}
                  />
                  <span className="text-[12px] font-medium text-ink leading-snug truncate">
                    {workstream.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-ink-4 flex-shrink-0">
                  {workstream.progress}%
                </span>
              </div>
              <div className="h-[3px] rounded-full overflow-hidden bg-rule">
                <span
                  className={`block h-full rounded-full ${toneClass(workstream.status)}`}
                  style={{ width: `${workstream.progress}%` }}
                />
              </div>
              <div className="mt-1.5 text-[10px] font-mono text-ink-5 tabular-nums">
                {workstream.services} service
                {workstream.services !== 1 ? "s" : ""}
              </div>
            </div>
          );
        })}
      </div>

      {/* Collapse / expand tail */}
      {hiddenCount > 0 && !showAll ? (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="mt-3 w-full py-2 rounded-lg border border-dashed border-rule text-[11px] text-ink-4 hover:text-ink hover:border-ink-5/40 transition-colors"
        >
          + {hiddenCount} more workstream{hiddenCount !== 1 ? "s" : ""}
        </button>
      ) : showAll && sorted.length > VISIBLE_DEFAULT ? (
        <button
          type="button"
          onClick={() => setShowAll(false)}
          className="mt-3 w-full py-2 text-[11px] text-ink-5 hover:text-ink-4 transition-colors"
        >
          Show less
        </button>
      ) : null}
    </div>
  );
}

function ApprovePlanControl() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const approvePlan = useApprovePlanMutation(eventId);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const approved = isApprovedPlanStatus(snapshot?.overview.status ?? "");
  const canApprove = snapshot?.definitionOfDone.canApprove ?? false;
  const planId = snapshot?.overview.planId;

  if (approved) {
    return (
      <div className="inline-flex items-center gap-2 h-8 px-3 rounded-[5px] text-[12.5px] font-medium bg-ok-tint text-ok">
        <Icon name="Check" size={14} />
        Plan approved.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        variant="primary"
        size="sm"
        disabled={!planId || !canApprove || approvePlan.isPending}
        onClick={() => {
          if (!planId) return;
          setErrorMessage(null);
          approvePlan.mutate(planId, {
            onError: (error) =>
              setErrorMessage(
                getApiErrorMessage(error, "Plan is not ready for approval."),
              ),
          });
        }}
      >
        {approvePlan.isPending ? "Approving..." : "Approve plan"}
      </Button>
      {errorMessage ? (
        <p className="max-w-[280px] text-right text-[12px] leading-[1.4] text-danger m-0">
          {errorMessage}
        </p>
      ) : (
        <p className="max-w-[280px] text-right text-[12px] leading-[1.4] text-inverse-muted m-0">
          {canApprove ? "Checklist complete." : "Complete the checklist first."}
        </p>
      )}
    </div>
  );
}

export function EventorchPlanDashboard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const [editOpen, setEditOpen] = useState(false);

  return (
    <DesignShell active="brief">
      {(data, actions) => {
        const selectWorkstream = actions?.selectWorkstream ?? (() => {});
        const overview = snapshotQuery.data?.overview;
        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                open={editOpen}
                onOpenChange={setEditOpen}
                eventId={overview.eventId ?? eventId}
                defaults={{
                  name: overview.eventName ?? "",
                  eventType: overview.category ?? null,
                  venueName: overview.venueName,
                  venueAddress: overview.venueAddress,
                  timezone: overview.timezone ?? null,
                  startDate: overview.startDate,
                  endDate: overview.endDate,
                  description: null,
                  attendeeCount: overview.attendeeCount,
                  planningBudget:
                    overview.planningBudget != null
                      ? Number(overview.planningBudget)
                      : null,
                  corporateClient: overview.corporateClient,
                  leadPlannerName: overview.leadPlannerName,
                  leadPlannerId: overview.leadPlannerId,
                  planningDeadline: overview.planningDeadline,
                  planningCurrency: overview.planningCurrency,
                }}
              />
            ) : null}
            <article className="mx-auto max-w-[960px] animate-[eo-fade-in_180ms_ease-out] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-14">
              <div className="inline-flex items-center gap-2.5 mb-4 w-full">
                <span className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
                  Understanding of the brief
                </span>
                <span className="flex-1 h-[1px] bg-rule" />
                <button
                  className="inline-flex items-center gap-1.5 text-[10.5px] text-ink-4 hover:text-ink transition-colors"
                  onClick={() => setEditOpen(true)}
                  type="button"
                >
                  <Icon name="Edit" size={13} />
                  Edit
                </button>
                <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">
                  {data.event.code}
                </span>
              </div>
              <h1
                className={`m-0 mb-3 text-balance font-serif text-4xl font-normal leading-[1.08] tracking-[-0.02em] sm:text-[44px] lg:text-[52px] lg:leading-[1.05] ${data.event.isDatePast ? "text-danger" : "text-ink"}`}
              >
                {data.event.name}{" "}
                <em
                  className={`italic ${data.event.isDatePast ? "text-danger/70" : "text-accent"}`}
                >
                  {data.event.classification}
                </em>
              </h1>
              <p className="font-serif text-[19px] leading-[1.55] text-ink-3 mb-8 max-w-[640px] text-pretty">
                {data.services.length} services across {data.workstreams.length}{" "}
                workstreams, {data.risks.length} risk signal
                {data.risks.length !== 1 ? "s" : ""} are in the current plan.
              </p>

              <EventMeta data={data} />
              <Section num="01" title="Strategic objectives">
                <ObjectivesEditor planId={data.planId} eventId={eventId} />
                <AudienceEditor planId={data.planId} eventId={eventId} />
              </Section>

              <Section num="02" title="Workstreams">
                <Workstreams data={data} onSelect={selectWorkstream} />
              </Section>

              <div className="mt-10 grid grid-cols-1 items-start gap-6 rounded-xl bg-inverse-surface p-5 text-inverse-ink sm:p-7 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
                <div>
                  <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
                    Final review
                  </div>
                  <p className="text-inverse-ink font-serif text-[24px] italic tracking-[-0.01em] leading-[1.3] m-0 mt-2">
                    The plan can move forward when the checklist is complete and
                    The Big Idea is approved.
                  </p>
                  <div className="text-inverse-muted text-[13px] mt-2">
                    Review open fields, service scope, dependency reasons, risk
                    mitigations, and approve The Big Idea.
                  </div>
                </div>
                <ApprovePlanControl />
              </div>
            </article>
          </>
        );
      }}
    </DesignShell>
  );
}
