"use client";

import { useBriefUnderstanding } from "@/features/concept/hooks/use-planning";
import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { EditEventForm } from "@/features/event-catalog/components/edit-event-form";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { EventOverviewPageBody } from "@/features/event-workspace/components/event-overview-page-body";
import { useEventorchDesignData } from "@/features/event-workspace/hooks/use-design-dashboard-data";
import {
  useEventAuthorization,
  useEventTeamMembers,
  useStageReadiness,
} from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import {
  deriveCurrentStage,
  resolveStageStates,
} from "@/features/event-workspace/utilities/event-navigation";
import { coordinationRoleNextStep } from "@/features/event-workspace/utilities/event-overview-next-step";
import { useCan, useSession } from "@/infrastructure/session/index";
import type { EventStage } from "@eventorch/api/contracts/orchestration";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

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
              readinessState={
                currentStageReadiness.isLoading
                  ? "loading"
                  : currentStageReadiness.isError
                    ? "error"
                    : "ready"
              }
              teamState={
                teamMembers.isLoading
                  ? "loading"
                  : teamMembers.isError
                    ? "error"
                    : "ready"
              }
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
              onInviteTeam={() =>
                router.push(
                  `/settings/collaborators?returnTo=${encodeURIComponent(`/events/${eventId}/people?tab=team`)}`,
                )
              }
              showInviteQueueItem={
                can("org.members.manage") &&
                teamMembers.isSuccess &&
                teamMembers.data.length === 0
              }
            />
          </>
        );
      }}
    </DesignShell>
  );
}
