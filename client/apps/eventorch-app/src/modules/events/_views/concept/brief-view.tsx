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
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { BriefEngine } from "../brief/brief-engine";
import { BriefPageBody } from "./brief-page-body";
import {
  BriefUnderstandingMenu,
  UnderstandingContent,
} from "./understanding-view";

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
  const [briefFeedback, setBriefFeedback] = useState<string | null>(null);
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
                  onSuccess={() => {
                    setBriefDialogOpen(false);
                    setBriefFeedback(
                      "Brief saved. The Brief Understanding is ready for review.",
                    );
                  }}
                />
              </AppDialog>
            ) : null}
            {briefFeedback ? (
              <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-10">
                <Alert className="rounded-none border-0 border-l-2 border-success bg-success-tint px-4 py-3 text-success">
                  <AlertTitle className="text-sm font-semibold">
                    Brief saved
                  </AlertTitle>
                  <AlertDescription className="mt-1 text-sm text-ink-3">
                    {briefFeedback}
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}
            <header className="mx-auto grid max-w-7xl gap-7 px-4 pb-2 pt-10 sm:px-6 lg:grid-cols-3 lg:items-end lg:px-10">
              <div className="lg:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-ink-4">
                  Concept brief
                </p>
                <h1 className="mt-3 font-serif text-4xl font-normal tracking-tight text-ink lg:text-5xl">
                  Understanding of the brief
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-4">
                  The agreed facts, requirements and constraints shaping the
                  event.
                </p>
              </div>
              <div className="flex items-center gap-2 lg:justify-end">
                <MainButton
                  onClick={() => setBriefDialogOpen(true)}
                  size="default"
                  type="button"
                  variant={hasUnderstanding ? "primaryOutline" : "primary"}
                >
                  <Icon className="mr-2 size-4" name="Upload" />
                  {hasUnderstanding ? "Upload new source" : "Upload brief"}
                </MainButton>
                {hasUnderstanding ? (
                  <BriefUnderstandingMenu planId={planId} />
                ) : null}
              </div>
            </header>
            <UnderstandingContent embedded />
            <BriefPageBody
              eventId={eventId}
              hasUnderstanding={hasUnderstanding}
              versions={briefVersions}
            />
          </>
        );
      }}
    </DesignShell>
  );
}
