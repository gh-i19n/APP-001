"use client";

import { Button } from "@eventorch/ui/components/button";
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
import Link from "next/link";
import { useParams } from "next/navigation";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useBriefUnderstanding,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import {
  BriefUnderstandingDocument,
  BriefUnderstandingReviewPanel,
} from "../dashboards/brief-understanding-document";
import { DesignShell } from "../dashboards/shared/design-shell";

/**
 * The Brief Understanding as its own Concept section: the living document
 * only — source material and intake live on the Brief page, parallel to how
 * the Big Idea owns its own page.
 */
export function UnderstandingView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);

  return (
    <DesignShell active="concept">
      <article className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pb-24 lg:pt-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Concept
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Brief Understanding
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
            The shared reading of the brief — review each chapter, settle open
            decisions, and confirm it before the Big Idea.
          </p>
        </div>
        {planId && understandingQuery.data ? (
          <div className="mb-8">
            <BriefUnderstandingReviewPanel
              clientContacts={snapshotQuery.data?.overview.clientContacts ?? []}
              eventId={eventId}
              latestVersionNumber={understandingQuery.data.latestVersionNumber}
              planId={planId}
            />
          </div>
        ) : null}
        {understandingQuery.isLoading || snapshotQuery.isLoading ? (
          <Skeleton className="h-64 w-full rounded-lg" />
        ) : understandingQuery.isError ? (
          <Empty>
            <EmptyMedia variant="icon">
              <Icon name="FileText" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>Unable to load the Brief Understanding</EmptyTitle>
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
        ) : understandingQuery.data == null && eventId ? (
          <Empty>
            <EmptyMedia variant="icon">
              <Icon name="ClipboardList" />
            </EmptyMedia>
            <EmptyHeader>
              <EmptyTitle>No brief understanding yet</EmptyTitle>
              <EmptyDescription>
                Upload the event brief on the Brief page to generate the
                understanding document.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild size="sm" variant="outline">
                <Link href={`/events/${eventId}/concept/brief`}>
                  <Icon className="mr-2 size-4" name="Upload" />
                  Go to the Brief
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        ) : understandingQuery.data ? (
          <BriefUnderstandingDocument
            clientContacts={snapshotQuery.data?.overview.clientContacts}
            planId={planId}
            understanding={understandingQuery.data}
          />
        ) : null}
      </article>
    </DesignShell>
  );
}
