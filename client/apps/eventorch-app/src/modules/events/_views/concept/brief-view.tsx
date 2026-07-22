"use client";

import { useParams } from "next/navigation";
import { DesignShell } from "../dashboards/shared/design-shell";
import { useState } from "react";
import {
  useBriefUnderstanding,
  useBriefVersions,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import { EditEventForm } from "../catalog/edit-event-form";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { BriefEngine } from "../brief/brief-engine";
import { BriefPageBody } from "./brief-page-body";
import { UnderstandingContent } from "./understanding-view";

/**
 * The Brief page owns source material and intake: event facts, brief
 * upload, analysis status, and the Brief Understanding document as one
 * composite canonical section. Generating workstreams and services remains a
 * Coordination-stage action on the Services page.
 */
export function BriefView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const [editOpen, setEditOpen] = useState(false);
  const [briefDialogOpen, setBriefDialogOpen] = useState(false);
  const hasUnderstanding = understandingQuery.data != null;
  const briefVersions = useBriefVersions(eventId).data ?? [];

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
            <BriefPageBody
              eventId={eventId}
              hasUnderstanding={hasUnderstanding}
              onUploadNewVersion={() => setBriefDialogOpen(true)}
              versions={briefVersions}
            />
            <UnderstandingContent />
          </>
        );
      }}
    </DesignShell>
  );
}
