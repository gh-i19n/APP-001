"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { DesignShell } from "../dashboards/shared/design-shell";
import { EditEventForm } from "../catalog/edit-event-form";
import { EventPlanningHero } from "../dashboards/event-planning-hero";
import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { usePlannerEventBlueprint } from "../../hooks/use-planner-event";
import { resolveStageStates } from "../../lib/event-navigation";
import { EventNavigationCard } from "./event-navigation-card";
import { summarizeServiceHealth } from "./event-overview-health";
import { OverviewAttentionBlock } from "./overview-attention-block";
import { OverviewLifecycleCard } from "./overview-lifecycle-card";

export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const blueprint = usePlannerEventBlueprint(eventId);
  const stageStates = resolveStageStates(
    blueprint.data?.stageStates ?? null,
    blueprint.data?.status ?? null,
  );
  const [editOpen, setEditOpen] = useState(false);

  return (
    <DesignShell active="overview">
      {(data) => {
        const overview = snapshotQuery.data?.overview;
        const totalServices = data.services.length;
        const { atRisk: atRiskServices, onTrack: onTrackServices } =
          summarizeServiceHealth(data.services);
        const nextHref = !eventId
          ? "/events"
          : data.workstreams.length === 0
            ? `/events/${eventId}/concept/brief`
            : atRiskServices > 0
              ? `/events/${eventId}/control/risks`
              : `/events/${eventId}/my-work`;
        const nextLabel =
          data.workstreams.length === 0
            ? "Continue the brief"
            : atRiskServices > 0
              ? "Review event risks"
              : "Review assigned work";
        const nextDescription =
          data.workstreams.length === 0
            ? "Start by completing the brief understanding to generate workstreams and services."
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

                <div className="mb-8">
                  <OverviewLifecycleCard
                    eventId={eventId}
                    handover={data.coordinationHandover}
                    stageStates={stageStates}
                  />
                </div>

                <OverviewAttentionBlock eventId={eventId} />

                <div className="overflow-hidden rounded-xl border border-rule bg-eo-card">
                  <div className="grid gap-4 p-6 sm:grid-cols-2">
                    <div className="rounded-lg border border-rule bg-paper p-4 text-center">
                      <span className="block text-2xl font-semibold tabular-nums text-ok">
                        {onTrackServices}
                      </span>
                      <span className="block text-sm text-ink-5">
                        Services on track
                      </span>
                    </div>
                    <div className="rounded-lg border border-rule bg-paper p-4 text-center">
                      <span className="block text-2xl font-semibold tabular-nums text-risk">
                        {atRiskServices}
                      </span>
                      <span className="block text-sm text-ink-5">
                        Services at risk
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <EventNavigationCard
                  actionLabel="Open Concept"
                  description="Review the brief understanding, Big Idea, open questions, and concept approval."
                  href={
                    eventId ? `/events/${eventId}/concept/brief` : "/events"
                  }
                  icon="LucideSparkles"
                  title="Concept"
                />
                <EventNavigationCard
                  actionLabel="Open Coordination"
                  description="Coordinate the master plan, services, vendors, budget, and readiness."
                  href={
                    eventId
                      ? `/events/${eventId}/coordination/services`
                      : "/events"
                  }
                  icon="LayoutDashboard"
                  title="Coordination"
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
                  href={
                    eventId ? `/events/${eventId}/control/risks` : "/events"
                  }
                  icon="AlertTriangle"
                  title="Needs attention"
                />
                <EventNavigationCard
                  actionLabel="Open Budget"
                  description="Track allocations, quotes, commitments, invoices, payments, and variance."
                  href={
                    eventId
                      ? `/events/${eventId}/coordination/budget`
                      : "/events"
                  }
                  icon="Wallet"
                  title="Budget"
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
