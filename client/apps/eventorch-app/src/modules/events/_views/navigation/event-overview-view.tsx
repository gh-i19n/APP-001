"use client";

import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { EventNavigationCard } from "./event-navigation-card";

export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="overview" useRail={false}>
      {(data) => {
        const atRiskServices = data.services.filter(
          (service) => service.isAtRisk,
        ).length;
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

        return (
          <section className="mx-auto w-full max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-10">
            <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                  Event overview
                </p>
                <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
                  {data.event.name}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-4">
                  Start here to see what needs attention, then move into Plan,
                  Delivery, Budget, or your assigned work.
                </p>
              </div>
              <div className="min-w-64 rounded-xl border border-rule bg-eo-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                    Planning readiness
                  </span>
                  <span className="font-mono text-sm font-semibold text-ink">
                    {data.readiness.overall}%
                  </span>
                </div>
                <Progress className="mt-3" value={data.readiness.overall} />
              </div>
            </div>

            <div className="mb-8 rounded-xl border border-accent/20 bg-accent-tint p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-accent">
                  <Icon name="ArrowRight" size={16} />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                    Recommended next step
                  </p>
                  <Link
                    className="mt-1 inline-flex items-center gap-2 font-serif text-xl font-semibold text-ink hover:text-accent"
                    href={nextHref}
                  >
                    {nextLabel}
                    <Icon name="ChevronRight" size={15} />
                  </Link>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <EventNavigationCard
                actionLabel="Open Plan"
                description="Review the brief, strategy, open items, workstreams, risks, and dependencies."
                href={
                  eventId ? `/events/${eventId}/plan/understanding` : "/events"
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
        );
      }}
    </DesignShell>
  );
}
