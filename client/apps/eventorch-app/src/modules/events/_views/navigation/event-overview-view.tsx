"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { InviteTeamModal } from "@/modules/invitations/components/invite-team-modal";
import type { SendInviteOutcome } from "@/modules/invitations/services/workspace-invitation.service";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useEventorchDesignData } from "../dashboards/shared/use-design-dashboard-data";
import { EditEventForm } from "../catalog/edit-event-form";
import {
  usePlanningDashboardSnapshotByEvent,
  useBriefUnderstanding,
} from "../../hooks/use-corporate-plan";
import { useEventTeamMembers, useStageReadiness } from "../../hooks/use-planner-event";
import {
  deriveCurrentStage,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
} from "../../lib/event-navigation";
import { EventOverviewPageBody } from "./event-overview-page-body";
import { EventActionGuard } from "../../components/event-permission-guard";
import type { EventStage } from "../../types/orchestration";

/** Loads the live lifecycle and planning records used by the event command centre. */
export function EventOverviewView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const router = useRouter();
  const searchParams = useSearchParams();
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
  const conceptReadiness = useStageReadiness(eventId, "CONCEPT");
  const teamMembers = useEventTeamMembers(eventId);
  const hasUnderstanding = understandingQuery.data != null;
  const [editOpen, setEditOpen] = useState(false);
  const [editFocusField, setEditFocusField] = useState<
    "leadPlannerId" | undefined
  >();
  const [inviteOpen, setInviteOpen] = useState(false);
  const isInviteOnboarding = searchParams.get("onboarding") === "1";
  const [inviteCompleted, setInviteCompleted] = useState(false);

  /** Closing or cancelling an invite never counts as completing team setup. */
  const handleInviteOpenChange = (open: boolean) => {
    setInviteOpen(open);
  };

  const handleInviteSent = (outcome: SendInviteOutcome) => {
    setInviteCompleted(true);
    if (!isInviteOnboarding || !eventId) return;
    const nextHref = stageEntryHref(currentStage, eventId);
    if (!nextHref) return;
    toast.success(
      outcome === "DIRECTLY_ADDED"
        ? "Teammate added. Opening the next planning step."
        : "Team invitation sent. Opening the next planning step.",
    );
    setInviteOpen(false);
    router.replace(nextHref);
  };

  return (
    <DesignShell active="overview">
      {(data) => {
        const overview = snapshotQuery.data?.overview;
        const blockingReadinessCheck = (
          currentStageReadiness.data?.groups ?? []
        )
          .flatMap((group) => group.checks)
          .find((check) => check.severity === "BLOCKER" && !check.complete);
        const conceptChecks = (conceptReadiness.data?.groups ?? []).flatMap(
          (group) => group.checks,
        );
        const conceptBlockers = conceptChecks.filter(
          (check) => check.severity === "BLOCKER" && !check.complete,
        ).length;
        const conceptComplete =
          stageStatusFor(stageStates, "concept") === "COMPLETE";
        const conceptCompletedCount = conceptChecks.filter(
          (check) => check.complete,
        ).length;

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
            {eventId ? (
              <EventActionGuard eventId={eventId} action="MANAGE_TEAM">
                <InviteTeamModal
                  eventId={eventId}
                  onOpenChange={handleInviteOpenChange}
                  onInviteSent={handleInviteSent}
                  open={inviteOpen}
                />
              </EventActionGuard>
            ) : null}
            <EventOverviewPageBody
              eventId={eventId}
              blockingReadinessCheck={blockingReadinessCheck}
              readinessState={currentStageReadiness.isLoading ? "loading" : currentStageReadiness.isError ? "error" : "ready"}
              conceptReadinessState={conceptReadiness.isLoading ? "loading" : conceptReadiness.isError ? "error" : "ready"}
              teamState={teamMembers.isLoading ? "loading" : teamMembers.isError ? "error" : "ready"}
              onRetryReadiness={() => {
                void currentStageReadiness.refetch();
                void conceptReadiness.refetch();
              }}
              onRetryTeam={() => void teamMembers.refetch()}
              conceptHandover={{
                blockerCount: conceptBlockers,
                checkCount: conceptChecks.length,
                complete: conceptComplete,
                completedCount: conceptCompletedCount,
              }}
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
              onInviteTeam={() => setInviteOpen(true)}
              showInviteQueueItem={teamMembers.isSuccess && teamMembers.data.length === 0 && !inviteCompleted}
            />
          </>
        );
      }}
    </DesignShell>
  );
}
