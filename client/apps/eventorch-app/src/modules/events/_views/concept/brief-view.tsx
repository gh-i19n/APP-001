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
import { EventPlanningHero } from "../dashboards/event-planning-hero";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { BriefEngine } from "../brief/brief-engine";
import { Card } from "@eventorch/ui/components/card";

/**
 * The Brief page owns source material and intake: event facts, brief
 * upload, analysis status. The Brief Understanding document lives on its
 * own Concept section; generating the planning workspace (workstreams and
 * services) is a Coordination-stage action and lives on the Services page.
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
            <article className="px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
              <EventPlanningHero data={data} onEdit={() => setEditOpen(true)} />

              <Card className="mt-8 overflow-hidden rounded-xl bg-eo-card">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <Icon className="text-accent" name="FileText" size={16} />
                    <p className="m-0 text-sm font-semibold text-ink">
                      Event brief
                    </p>
                    {hasUnderstanding ? (
                      <Badge className="px-2 py-0.5" variant="successOutline">
                        analysed
                      </Badge>
                    ) : (
                      <Badge className="px-2 py-0.5" variant="warningOutline">
                        not uploaded
                      </Badge>
                    )}
                  </div>
                  <Button
                    onClick={() => setBriefDialogOpen(true)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Icon className="mr-2 size-4" name="Upload" />
                    {hasUnderstanding ? "Upload a new version" : "Upload brief"}
                  </Button>
                </div>
                <div className="px-5 py-4">
                  {hasUnderstanding && eventId ? (
                    <p className="m-0 text-sm text-ink-4">
                      The brief was analysed into a Brief Understanding. Review
                      it, settle open decisions, and confirm it there.{" "}
                      <Link
                        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                        href={`/events/${eventId}/concept/understanding`}
                      >
                        Open the Brief Understanding
                        <Icon name="ChevronRight" size={12} />
                      </Link>
                    </p>
                  ) : (
                    <p className="m-0 text-sm text-ink-4">
                      Upload or paste the client&apos;s brief to generate the
                      Brief Understanding — the shared document this event is
                      planned from.
                    </p>
                  )}
                  {briefVersions.length > 0 ? (
                    <ul className="m-0 mt-4 list-none divide-y divide-rule border-t border-rule p-0">
                      {briefVersions.map((version) => {
                        const rowContent = (
                          <>
                            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-paper-2 font-mono text-xs text-ink-4">
                              v{version.versionNumber}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2 text-xs text-ink-5">
                                <span className="uppercase tracking-wider">
                                  {version.source === "UPLOADED"
                                    ? "Uploaded file"
                                    : "Pasted text"}
                                </span>
                                <span>·</span>
                                <span>
                                  {new Intl.DateTimeFormat(undefined, {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                  }).format(new Date(version.createdAt))}
                                </span>
                                <span>·</span>
                                <span>{version.textLength} chars</span>
                              </span>
                              <span className="mt-1 block truncate text-xs text-ink-4">
                                {version.preview}
                              </span>
                            </span>
                          </>
                        );
                        const isLinked =
                          version.source === "UPLOADED" &&
                          version.documentId &&
                          eventId;
                        return (
                          <li key={version.id}>
                            {isLinked ? (
                              <Link
                                className="-mx-2 flex items-start gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-paper-2"
                                href={`/events/${eventId}/documents/${version.documentId}`}
                              >
                                {rowContent}
                                <Icon
                                  className="mt-0.5 shrink-0 text-ink-4"
                                  name="ChevronRight"
                                  size={13}
                                />
                              </Link>
                            ) : (
                              <div className="flex items-start gap-3 py-2.5">
                                {rowContent}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              </Card>
            </article>
          </>
        );
      }}
    </DesignShell>
  );
}
