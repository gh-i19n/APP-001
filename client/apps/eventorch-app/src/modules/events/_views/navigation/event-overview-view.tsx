"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DesignShell } from "../dashboards/shared/design-shell";
import { EditEventForm } from "../catalog/edit-event-form";
import { EventPlanningHero } from "../dashboards/event-planning-hero";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { EventNavigationCard } from "./event-navigation-card";

export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const [editOpen, setEditOpen] = useState(false);

  return (
    <DesignShell active="overview">
      {(data) => {
        const overview = snapshotQuery.data?.overview;
        const atRiskServices = data.services.filter(
          (service) => service.isAtRisk,
        ).length;
        const totalServices = data.services.length;
        const onTrackServices = data.services.filter(
          (service) => service.tone === "ok",
        ).length;
        const dodComplete = data.definitionOfDone.items.filter(
          (item) => item.complete,
        ).length;
        const dodTotal = data.definitionOfDone.items.length;
        const readinessOverall = data.readiness.overall;
        const readinessTone: "ok" | "warn" | "risk" =
          readinessOverall >= 70
            ? "ok"
            : readinessOverall >= 40
              ? "warn"
              : "risk";
        const readinessLabel =
          readinessOverall >= 70
            ? "Ready to proceed"
            : readinessOverall >= 40
              ? "Needs attention"
              : "Blocked";

        const nextHref = !eventId
          ? "/events"
          : data.workstreams.length === 0
            ? `/events/${eventId}/plan/understanding`
            : atRiskServices > 0
              ? `/events/${eventId}/plan/risks`
              : `/events/${eventId}/my-work`;
        const nextLabel =
          data.workstreams.length === 0
            ? "Continue the brief"
            : atRiskServices > 0
              ? "Review event risks"
              : "Review assigned work";
        const nextDescription =
          data.workstreams.length === 0
            ? "Start by completing the understanding of the brief to generate workstreams and services."
            : atRiskServices > 0
              ? `${atRiskServices} of ${totalServices} services need attention. Review and resolve risks.`
              : "Check clarifications and service tasks assigned to you.";

        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                open={editOpen}
                onOpenChange={setEditOpen}
                eventId={overview.eventId ?? eventId}
                planActive={data.workstreams.length > 0}
                defaults={{
                  name: overview.eventName ?? "",
                  eventType: overview.category ?? null,
                  venueName: overview.venueName,
                  venueAddress: overview.venueAddress,
                  timezone: overview.timezone ?? null,
                  startDate: overview.startDate,
                  endDate: overview.endDate,
                  description: overview.description ?? null,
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
            <section className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
              <EventPlanningHero data={data} onEdit={() => setEditOpen(true)} />

              <div className="mt-8">
                <Link
                  className="group mb-8 flex items-center justify-between rounded-lg border border-accent/15 bg-accent-tint/30 px-5 py-3 transition-colors hover:border-accent/30 hover:bg-accent-tint/50"
                  href={nextHref}
                >
                  <div className="flex items-center gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-accent/10 text-xs font-semibold text-accent">
                      1
                    </span>
                    <div>
                      <span className="text-sm font-medium text-ink">
                        {nextLabel}
                      </span>
                      <span className="ml-2 text-xs text-ink-4">
                        {nextDescription}
                      </span>
                    </div>
                  </div>
                  <Icon
                    className="shrink-0 text-ink-4 transition-colors group-hover:text-accent"
                    name="ChevronRight"
                    size={16}
                  />
                </Link>

                <div className="overflow-hidden rounded-xl border border-rule bg-eo-card">
                  <div className="flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center">
                    <div className="relative shrink-0">
                      <svg
                        className="size-[7.5rem] -rotate-90"
                        viewBox="0 0 120 120"
                      >
                        <circle
                          className="stroke-rule"
                          cx="60"
                          cy="60"
                          fill="none"
                          r="52"
                          strokeWidth="8"
                        />
                        <circle
                          className={
                            readinessTone === "ok"
                              ? "stroke-ok"
                              : readinessTone === "warn"
                                ? "stroke-warn"
                                : "stroke-risk"
                          }
                          cx="60"
                          cy="60"
                          fill="none"
                          r="52"
                          strokeDasharray={`${readinessOverall * 3.267} 326.7`}
                          strokeLinecap="round"
                          strokeWidth="8"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-2xl font-semibold tabular-nums leading-none text-ink">
                          {readinessOverall}
                        </span>
                        <span className="text-xs text-ink-4">%</span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-4">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                          Planning readiness
                        </span>
                        <Badge
                          className="ml-2 shrink-0 px-2 py-0.5 text-xs"
                          variant={
                            readinessTone === "ok"
                              ? "successOutline"
                              : readinessTone === "warn"
                                ? "warningOutline"
                                : "dangerOutline"
                          }
                        >
                          {readinessLabel}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="rounded-lg border border-rule bg-paper p-3 text-center">
                          <span className="block text-xl font-semibold tabular-nums text-ink">
                            {totalServices}
                          </span>
                          <span className="block text-xs text-ink-5">
                            Services
                          </span>
                        </div>
                        <div className="rounded-lg border border-rule bg-paper p-3 text-center">
                          <span className="block text-xl font-semibold tabular-nums text-ok">
                            {onTrackServices}
                          </span>
                          <span className="block text-xs text-ink-5">
                            On track
                          </span>
                        </div>
                        <div className="rounded-lg border border-rule bg-paper p-3 text-center">
                          <span className="block text-xl font-semibold tabular-nums text-risk">
                            {atRiskServices}
                          </span>
                          <span className="block text-xs text-ink-5">
                            At risk
                          </span>
                        </div>
                      </div>

                      {dodTotal > 0 ? (
                        <div className="flex items-center gap-2">
                          <Icon
                            className="text-ink-4"
                            name="ClipboardList"
                            size={13}
                          />
                          <span className="text-xs text-ink-4">
                            {dodComplete} of {dodTotal} readiness checks
                            complete
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <EventNavigationCard
                  actionLabel="Open Plan"
                  description="Review the brief, strategy, open items, workstreams, risks, and dependencies."
                  href={
                    eventId
                      ? `/events/${eventId}/plan/understanding`
                      : "/events"
                  }
                  icon="LayoutDashboard"
                  title="Plan"
                  value={`${data.workstreams.length}`}
                />
                <EventNavigationCard
                  actionLabel="Open Delivery"
                  description="Coordinate service ownership, vendor sourcing, tasks, and delivery status."
                  href={
                    eventId ? `/events/${eventId}/delivery/services` : "/events"
                  }
                  icon="Briefcase"
                  title="Delivery"
                  value={`${data.services.length}`}
                />
                <EventNavigationCard
                  actionLabel="Open My Work"
                  description="See clarifications and service tasks assigned to you with their discussion context."
                  href={eventId ? `/events/${eventId}/my-work` : "/events"}
                  icon="ClipboardList"
                  title="My Work"
                />
                <EventNavigationCard
                  actionLabel="Review risks"
                  description="Resolve risks and blockers before they delay services or client decisions."
                  href={eventId ? `/events/${eventId}/plan/risks` : "/events"}
                  icon="AlertTriangle"
                  title="Needs attention"
                  value={`${data.risks.length}`}
                />
                <EventNavigationCard
                  actionLabel="Open Budget"
                  description="Track allocations, quotes, commitments, invoices, payments, and variance."
                  href={eventId ? `/events/${eventId}/budget` : "/events"}
                  icon="Wallet"
                  title="Budget"
                  value={data.event.budgetLabel ?? undefined}
                />
                <EventNavigationCard
                  actionLabel="Open People"
                  description="Manage the planning team, client contacts, access, roles, and assignments."
                  href={eventId ? `/events/${eventId}/people` : "/events"}
                  icon="People"
                  title="People"
                />
              </div>
            </section>
          </>
        );
      }}
    </DesignShell>
  );
}
