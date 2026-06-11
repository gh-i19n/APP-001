"use client";

import { useParams, useRouter } from "next/navigation";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { DesignShell } from "./shared/design-shell";
import { useState } from "react";
import {
  useBigIdea,
  useBriefUnderstanding,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { EditEventForm } from "../catalog/edit-event-form";
import { BriefUnderstandingDocument } from "./brief-understanding-document";
import { EventPlanningHero } from "./event-planning-hero";
import { PlanningInitializationControl } from "./planning-initialization-control";

export function EventorchPlanDashboard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const router = useRouter();
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const bigIdeaQuery = useBigIdea(planId);
  const initializePlanning = useGeneratePlanMutation();
  const [editOpen, setEditOpen] = useState(false);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  return (
    <DesignShell active="brief">
      {(data) => {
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
            <article className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
              <div className="mb-8 flex justify-end">
                <PlanningInitializationControl
                  bigIdeaApproved={bigIdeaQuery.data?.status === "APPROVED"}
                  disabled={
                    understandingQuery.data?.status !== "CONFIRMED" ||
                    (data.workstreams.length > 0 &&
                      overview?.status !== "NEEDS_PLANNER_REVIEW")
                  }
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
                      onSuccess: () => {
                        router.push(`/events/${eventId}/planning/services`);
                      },
                    });
                  }}
                />
              </div>
              {lifecycleError ? (
                <p className="mb-4 text-sm text-danger">{lifecycleError}</p>
              ) : null}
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
            </article>
          </>
        );
      }}
    </DesignShell>
  );
}
