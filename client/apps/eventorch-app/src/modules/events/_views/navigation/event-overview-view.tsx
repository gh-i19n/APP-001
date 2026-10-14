"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useCan, useSession } from "@/lib/session";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useEventorchDesignData } from "../dashboards/shared/use-design-dashboard-data";
import { EditEventForm } from "../catalog/edit-event-form";
import {
  useBriefUnderstanding,
  useCoordinationCommercialWorkspace,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import {
  useEventAuthorization,
  useEventTeamMembers,
  useStageReadiness,
} from "../../hooks/use-planner-event";
import {
  deriveCurrentStage,
  resolveStageStates,
} from "../../lib/event-navigation";
import { EventOverviewPageBody } from "./event-overview-page-body";
import { coordinationRoleNextStep } from "./event-overview-next-step";
import type { EventStage } from "../../types/orchestration";

/** Loads the live lifecycle and planning records used by the event command centre. */
export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const router = useRouter();
  const { can } = useCan();
  const session = useSession();
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const understandingQuery = useBriefUnderstanding(
    snapshotQuery.data?.overview.planId,
  );
  const { eventStatus, eventStageStates } = useEventorchDesignData();
  const stageStates = resolveStageStates(eventStageStates, eventStatus);
  const currentStage = deriveCurrentStage(stageStates);
  const currentStageReadiness = useStageReadiness(
    eventId,
    currentStage.toUpperCase() as EventStage,
  );
  const teamMembers = useEventTeamMembers(eventId);
  const authorization = useEventAuthorization(eventId);
  const coordinationWorkspace = useCoordinationCommercialWorkspace(
    eventId,
    currentStage === "coordination",
  );
  const coordinationNextStepState: "loading" | "error" | "ready" =
    currentStage !== "coordination" || !eventId
      ? "ready"
      : authorization.isError ||
          teamMembers.isError ||
          coordinationWorkspace.isError
        ? "error"
        : authorization.data &&
            teamMembers.data &&
            coordinationWorkspace.data &&
            session.status !== "loading"
          ? "ready"
          : "loading";
  const hasUnderstanding = understandingQuery.data != null;
  const [editOpen, setEditOpen] = useState(false);
  const [editFocusField, setEditFocusField] = useState<
    "leadPlannerId" | undefined
  >();

  return (
    <DesignShell active="overview">
      {(data) => {
        const overview = snapshotQuery.data?.overview;
        const blockingReadinessCheck = (
          currentStageReadiness.data?.groups ?? []
        )
          .flatMap((group) => group.checks)
          .find((check) => check.severity === "BLOCKER" && !check.complete);
        const roleSpecificNextStep =
          eventId &&
          coordinationNextStepState === "ready" &&
          currentStage === "coordination" &&
          authorization.data &&
          teamMembers.data &&
          coordinationWorkspace.data
            ? coordinationRoleNextStep({
                eventId,
                authorization: {
                  role: authorization.data.myEventRole,
                  permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
                },
                organizationRole: session.data?.user.orgRole ?? null,
                currentUserId: session.data?.user.id ?? null,
                teamMembers: teamMembers.data,
                packages: coordinationWorkspace.data.packages,
              })
            : null;
        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                open={editOpen}
                onOpenChange={setEditOpen}
                initialFocusField={editFocusField}
                eventId={overview.eventId ?? eventId}
                planActive={data.capabilities.length > 0}
                hasUnderstanding={hasUnderstanding}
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
            <EventOverviewPageBody
              eventId={eventId}
              blockingReadinessCheck={blockingReadinessCheck}
              coordinationNextStep={roleSpecificNextStep}
              coordinationNextStepState={coordinationNextStepState}
              onRetryCoordinationNextStep={() => {
                void authorization.refetch();
                void teamMembers.refetch();
                void coordinationWorkspace.refetch();
              }}
              readinessState={currentStageReadiness.isLoading ? "loading" : currentStageReadiness.isError ? "error" : "ready"}
              teamState={teamMembers.isLoading ? "loading" : teamMembers.isError ? "error" : "ready"}
              onRetryReadiness={() => {
                void currentStageReadiness.refetch();
              }}
              onRetryTeam={() => void teamMembers.refetch()}
              teamCount={teamMembers.data?.length ?? null}
              currentStage={currentStage}
              data={data}
              onEditEvent={() => {
                setEditFocusField(undefined);
                setEditOpen(true);
              }}
              onEditLeadPlanner={() => {
                setEditFocusField("leadPlannerId");
                setEditOpen(true);
              }}
              onInviteTeam={() => router.push(`/settings/collaborators?returnTo=${encodeURIComponent(`/events/${eventId}/people?tab=team`)}`)}
              showInviteQueueItem={can("org.members.manage") && teamMembers.isSuccess && teamMembers.data.length === 0}
            />
          </>
        );
      }}
    </DesignShell>
  );
}
