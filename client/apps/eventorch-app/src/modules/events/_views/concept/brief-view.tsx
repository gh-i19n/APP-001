"use client";

import { useParams, useRouter } from "next/navigation";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useState } from "react";
import {
  useBigIdea,
  useBriefUnderstanding,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { EditEventForm } from "../catalog/edit-event-form";
import {
  BriefUnderstandingDocument,
  BriefUnderstandingReviewPanel,
} from "../dashboards/brief-understanding-document";
import { EventPlanningHero } from "../dashboards/event-planning-hero";
import { PlanningInitializationControl } from "../dashboards/planning-initialization-control";

import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { BriefEngine } from "../brief/brief-engine";

export function BriefView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const router = useRouter();
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const bigIdeaQuery = useBigIdea(planId);
  const initializePlanning = useGeneratePlanMutation(eventId);
  const [editOpen, setEditOpen] = useState(false);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const [briefDialogOpen, setBriefDialogOpen] = useState(false);

  return (
    <DesignShell active="concept">
      {(data) => {
        const overview = snapshotQuery.data?.overview;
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
            {eventId ? (
              <AppDialog
                className="sm:max-w-4xl"
                open={briefDialogOpen}
                onOpenChange={setBriefDialogOpen}
                title="Upload event brief"
              >
                <p className="text-sm text-ink-4 mb-4">
                  Paste your event brief below. The Brief Engine will extract
                  event details, objectives, audience, and requirements.
                </p>
                <BriefEngine
                  eventId={eventId}
                  onCancel={() => setBriefDialogOpen(false)}
                  onSuccess={() => setBriefDialogOpen(false)}
                />
              </AppDialog>
            ) : null}
            <article className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
              <div className="mb-8 flex justify-end">
                <PlanningInitializationControl
                  understandingGenerated={understandingQuery.data != null}
                  bigIdeaGenerated={bigIdeaQuery.data != null}
                  disabled={
                    data.workstreams.length > 0 &&
                    overview?.status !== "NEEDS_PLANNER_REVIEW"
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
                        router.push(`/events/${eventId}/coordination/services`);
                      },
                    });
                  }}
                />
              </div>
              {lifecycleError ? (
                <p className="mb-4 text-sm text-danger">{lifecycleError}</p>
              ) : null}
              <EventPlanningHero data={data} onEdit={() => setEditOpen(true)} />
              {planId && understandingQuery.data ? (
                <div className="mt-8">
                  <BriefUnderstandingReviewPanel
                    clientContacts={
                      snapshotQuery.data?.overview.clientContacts ?? []
                    }
                    eventId={eventId}
                    latestVersionNumber={
                      understandingQuery.data.latestVersionNumber
                    }
                    planId={planId}
                  />
                </div>
              ) : null}
              {understandingQuery.isLoading ? (
                <Skeleton className="mt-8 h-64 w-full rounded-lg" />
              ) : understandingQuery.isError ? (
                <Empty className="mt-8">
                  <EmptyMedia variant="icon">
                    <Icon name="FileText" />
                  </EmptyMedia>
                  <EmptyHeader>
                    <EmptyTitle>Unable to load the Brief</EmptyTitle>
                    <EmptyDescription>
                      {getApiErrorMessage(
                        understandingQuery.error,
                        "An unexpected error occurred while loading the Brief Understanding.",
                      )}
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => understandingQuery.refetch()}
                    >
                      Retry
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : understandingQuery.data === null && eventId ? (
                <Empty className="mt-8">
                  <EmptyMedia variant="icon">
                    <Icon name="ClipboardList" />
                  </EmptyMedia>
                  <EmptyHeader>
                    <EmptyTitle>No brief uploaded yet</EmptyTitle>
                    <EmptyDescription>
                      Upload your event brief to generate a Brief Understanding.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setBriefDialogOpen(true)}
                    >
                      <Icon name="Upload" className="mr-2 size-4" />
                      Upload brief
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : understandingQuery.data ? (
                <div className="mt-12">
                  <BriefUnderstandingDocument
                    clientContacts={snapshotQuery.data?.overview.clientContacts}
                    planId={planId}
                    understanding={understandingQuery.data}
                  />
                </div>
              ) : null}
            </article>
          </>
        );
      }}
    </DesignShell>
  );
}
