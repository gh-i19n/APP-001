"use client";

import { Button } from "@eventorch/ui/components/button";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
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
  useBigIdea,
  useBriefUnderstanding,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { EditEventForm } from "../catalog/edit-event-form";
import { BriefUnderstandingDocument } from "./brief-understanding-document";
import { EventPlanningHero } from "./event-planning-hero";
import { PlanningInitializationControl } from "./planning-initialization-control";

function Section({
  children,
  title,
}: {
  readonly children: React.ReactNode;
  readonly title: string;
}) {
  return (
    <section className="mt-14 first:mt-0">
      <div className="mb-5 flex items-baseline gap-4">
        <AiGeneratedMarker className="pt-2" iconOnly />
        <h2 className="font-serif text-2xl font-medium tracking-tight text-ink m-0">
          {title}
        </h2>
      </div>
      {children}
    </section>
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
      <p className="mb-6 max-w-2xl font-serif text-base leading-relaxed text-ink-3">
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-risk-tint text-risk border border-risk/20">
            <span className="w-1 h-1 rounded-full bg-risk flex-shrink-0" />
            {actionCount} unscoped
          </span>
        ) : null}
        {warnCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-warn-tint text-warn border border-warn/20">
            <span className="w-1 h-1 rounded-full bg-warn flex-shrink-0" />
            {warnCount} in progress
          </span>
        ) : null}
        {okCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-ok-tint text-ok border border-ok/20">
            <span className="w-1 h-1 rounded-full bg-ok flex-shrink-0" />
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
                    className={`mt-0.5 h-1.5 w-1.5 flex-shrink-0 rounded-full ${toneClass(workstream.status)}`}
                  />
                  <span className="text-xs font-medium text-ink leading-snug truncate">
                    {workstream.name}
                  </span>
                </div>
                <span className="text-xs font-mono tabular-nums text-ink-4 flex-shrink-0">
                  {workstream.progress}%
                </span>
              </div>
              <div className="h-px rounded-full overflow-hidden bg-rule">
                <span
                  className={`block h-full rounded-full ${toneClass(workstream.status)}`}
                  style={{ width: `${workstream.progress}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs font-mono text-ink-5 tabular-nums">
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
          className="mt-3 w-full py-2 rounded-lg border border-dashed border-rule text-xs text-ink-4 hover:text-ink hover:border-ink-5/40 transition-colors"
        >
          + {hiddenCount} more workstream{hiddenCount !== 1 ? "s" : ""}
        </button>
      ) : showAll && sorted.length > VISIBLE_DEFAULT ? (
        <button
          type="button"
          onClick={() => setShowAll(false)}
          className="mt-3 w-full py-2 text-xs text-ink-5 hover:text-ink-4 transition-colors"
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
      <div className="inline-flex items-center gap-2 h-8 px-3 rounded-md text-xs font-medium bg-ok-tint text-ok">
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
        <p className="max-w-xs text-right text-xs leading-snug text-danger m-0">
          {errorMessage}
        </p>
      ) : (
        <p className="max-w-xs text-right text-xs leading-snug text-inverse-muted m-0">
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
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const bigIdeaQuery = useBigIdea(planId);
  const initializePlanning = useGeneratePlanMutation();
  const [editOpen, setEditOpen] = useState(false);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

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
            <article className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
              <EventPlanningHero
                data={data}
                onEdit={() => setEditOpen(true)}
                understandingStatus={understandingQuery.data?.status}
              />
              {understandingQuery.data ? (
                <BriefUnderstandingDocument
                  clientContacts={snapshotQuery.data?.overview.clientContacts}
                  planId={planId}
                  understanding={understandingQuery.data}
                />
              ) : null}
              {lifecycleError ? (
                <p className="mt-4 text-sm text-danger">{lifecycleError}</p>
              ) : null}

              {understandingQuery.data?.status === "CONFIRMED" &&
              (data.workstreams.length === 0 ||
                overview?.status === "NEEDS_PLANNER_REVIEW") ? (
                <div className="mt-10 lg:mt-14">
                  <PlanningInitializationControl
                    bigIdeaApproved={bigIdeaQuery.data?.status === "APPROVED"}
                    hasWorkspace={data.workstreams.length > 0}
                    initializing={initializePlanning.isPending}
                    onInitialize={() => {
                      if (!planId) return;
                      setLifecycleError(null);
                      initializePlanning.mutate(planId, {
                        onError: (error) =>
                          setLifecycleError(
                            getApiErrorMessage(
                              error,
                              "Unable to initialize the planning workspace.",
                            ),
                          ),
                        onSuccess: () => void snapshotQuery.refetch(),
                      });
                    }}
                  />
                </div>
              ) : null}

              {data.workstreams.length > 0 ? (
                <Section title="Workstreams">
                  <Workstreams data={data} onSelect={selectWorkstream} />
                </Section>
              ) : null}

              {data.workstreams.length > 0 ? (
                <div className="mt-10 grid grid-cols-1 items-start gap-6 rounded-xl bg-inverse-surface p-5 text-inverse-ink sm:p-7 lg:mt-14 lg:flex lg:items-center lg:justify-between">
                  <div>
                    <div className="text-ink-4 text-xs font-medium tracking-widest uppercase">
                      Final review
                    </div>
                    <p className="text-inverse-ink font-serif text-2xl italic tracking-tight leading-snug m-0 mt-2">
                      The plan can move forward when the checklist is complete
                      and The Big Idea is approved.
                    </p>
                    <div className="text-inverse-muted text-xs mt-2">
                      Review open fields, service scope, dependency reasons,
                      risk mitigations, and approve The Big Idea.
                    </div>
                  </div>
                  <ApprovePlanControl />
                </div>
              ) : null}
            </article>
          </>
        );
      }}
    </DesignShell>
  );
}
