"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { InviteTeamModal } from "@/modules/invitations/components/invite-team-modal";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useEventorchDesignData } from "../dashboards/shared/use-design-dashboard-data";
import { EditEventForm } from "../catalog/edit-event-form";
import {
  usePlanningDashboardSnapshotByEvent,
  useBriefUnderstanding,
} from "../../hooks/use-corporate-plan";
import { useStageReadiness } from "../../hooks/use-planner-event";
import {
  deriveCurrentStage,
  resolveStageStates,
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
  const hasUnderstanding = understandingQuery.data != null;
  const [editOpen, setEditOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [teamInvited, setTeamInvited] = useState(
    () => searchParams.get("onboarding") !== "1",
  );

  /** Closes the onboarding detour and returns the planner to the clean Overview URL. */
  const handleInviteOpenChange = (open: boolean) => {
    setInviteOpen(open);
    if (!open) {
      setTeamInvited(true);
      if (eventId) router.replace(`/events/${eventId}/overview`);
    }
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
        const conceptCoverage = conceptComplete
          ? 100
          : conceptChecks.length === 0
            ? 0
            : Math.round(
                (conceptChecks.filter((check) => check.complete).length * 100) /
                  conceptChecks.length,
              );

        return (
          <>
            {overview && eventId ? (
              <EditEventForm
                open={editOpen}
                onOpenChange={setEditOpen}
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
                  open={inviteOpen}
                />
              </EventActionGuard>
            ) : null}
            <EventOverviewPageBody
              eventId={eventId}
              blockingReadinessCheck={blockingReadinessCheck}
              conceptHandover={{
                blockerCount: conceptBlockers,
                complete: conceptComplete,
                coveragePercent: conceptCoverage,
              }}
              currentStage={currentStage}
              data={data}
              onEditEvent={() => setEditOpen(true)}
              onInviteTeam={() => setInviteOpen(true)}
              showInviteQueueItem={!teamInvited}
            />
          </>
        );
      }}
    </DesignShell>
  );
}
