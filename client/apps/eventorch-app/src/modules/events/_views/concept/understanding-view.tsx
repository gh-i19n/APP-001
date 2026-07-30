"use client";

import { MainButton } from "@eventorch/ui/lib/button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import { useParams } from "next/navigation";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useBriefUnderstanding,
  useExportBriefUnderstandingMutation,
  useFieldMetadata,
  usePlanningDashboardSnapshotByEvent,
} from "../../hooks/use-corporate-plan";
import {
  useEventAuthorization,
  useReopenConceptMutation,
} from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { EventActionGuard, ReadOnlyNotice } from "../../components/event-permission-guard";
import {
  BriefUnderstandingDocument,
  BriefUnderstandingReviewPanel,
  UNDERSTANDING_CHAPTER_COUNT,
} from "../dashboards/brief-understanding-document";
import { buildProvenanceBySection } from "../dashboards/brief-understanding-provenance";
import { DesignShell } from "../dashboards/shared/design-shell";
import { UnderstandingFactStrip } from "../dashboards/understanding-fact-strip";
import { ReopenConceptDialog } from "./reopen-concept-dialog";

const understandingStatusLabel: Record<string, string> = {
  DRAFT: "Draft",
  UNDER_REVIEW: "Under review",
  CHANGES_REQUESTED: "Changes requested",
  CONFIRMED: "Confirmed",
};

interface UnderstandingContentProps {
  readonly embedded?: boolean;
}

interface BriefUnderstandingMenuProps {
  readonly planId?: string;
}

/**
 * Keeps sharing and file downloads behind one quiet document action menu.
 * It can sit beside whichever primary action owns the surrounding page.
 */
export function BriefUnderstandingMenu({
  planId,
}: BriefUnderstandingMenuProps) {
  const exportMutation = useExportBriefUnderstandingMutation(planId);
  const [exportError, setExportError] = useState<string | null>(null);

  /** Downloads the current interpreted baseline in the planner's chosen format. */
  async function handleExport(format: "pdf" | "docx") {
    setExportError(null);
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `brief-understanding.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(
        getApiErrorMessage(error, "Unable to export the Brief Understanding."),
      );
    }
  }

  /** Shares the current Brief URL, falling back to copying it for browsers without a native share sheet. */
  async function handleShare() {
    setExportError(null);
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Understanding of the brief",
          url: window.location.href,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setExportError("Unable to share this brief.");
    }
  }

  if (!planId) return null;

  return (
    <div className="relative">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <MainButton
            ariaLabel="Share and download"
            className="bg-paper-2"
            isDisabled={exportMutation.isPending}
            size="icon"
            title="Share and download"
            type="button"
            variant="ghost"
          >
            <Icon name="MoreHorizontal" provider="lucide" size={16} />
          </MainButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={handleShare}>
            <Icon name="Copy" provider="lucide" size={14} />
            Share
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleExport("pdf")}>
            <Icon name="Download" provider="lucide" size={14} />
            Download as PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleExport("docx")}>
            <Icon name="Download" provider="lucide" size={14} />
            Download as DOCX
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {exportError ? (
        <p className="absolute right-0 top-full mt-1 whitespace-nowrap text-xs text-danger">
          {exportError}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The living Brief Understanding document. It is reusable inside the Brief
 * page, which is the canonical Concept destination for both source intake and
 * interpreted planning intelligence.
 */
export function UnderstandingContent({
  embedded = false,
}: UnderstandingContentProps) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const understandingQuery = useBriefUnderstanding(planId);
  const provenance = buildProvenanceBySection(useFieldMetadata(eventId).data);
  const hasUnderstanding = Boolean(understandingQuery.data);
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const authorization = useEventAuthorization(eventId);
  const canEditConcept = canEventAction(
    authorization.data
      ? { role: authorization.data.myEventRole, permissions: authorization.data.myPermissions }
      : null,
    "EDIT_CONCEPT",
  );
  const reopenConcept = useReopenConceptMutation(eventId);
  const [reopenDialogOpen, setReopenDialogOpen] = useState(false);

  return (
    <article
      className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 ${
        embedded ? "pb-8 pt-8" : "pb-16 pt-8 lg:pb-24 lg:pt-12"
      }`}
      id="brief-understanding"
    >
      <div
        className={
          embedded
            ? "hidden"
            : "mb-8 flex flex-wrap items-start justify-between gap-4"
        }
      >
        {!embedded ? (
          <div>
            <>
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Concept
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-3xl font-semibold text-ink">
                  Brief Understanding
                </h1>
                {understandingQuery.data ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-tint px-2.5 py-1 text-xs font-medium text-ok">
                    {understandingStatusLabel[understandingQuery.data.status]}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
                Derive event decisions from the source brief, resolve open
                questions, and confirm this baseline before the Big Idea is
                generated.
              </p>
            </>
          </div>
        ) : null}
        {hasUnderstanding && !embedded ? (
          <BriefUnderstandingMenu planId={planId} />
        ) : null}
      </div>
      {conceptLocked && hasUnderstanding ? (
        <div className="mb-8 flex flex-wrap items-center gap-3 border-y border-rule py-4">
          <Icon className="shrink-0 text-ink-4" name="FileCheck" size={15} />
          <p className="m-0 flex-1 text-sm text-ink-3">
            <span className="font-medium text-ink">
              Concept approved &amp; locked.
            </span>{" "}
            This is the baseline the client signed off on — it can&rsquo;t be
            edited in place. Reopen it for amendment to make changes; the client
            must re-approve before you can complete Concept.
          </p>
          {eventId ? (
            <EventActionGuard eventId={eventId} action="EDIT_CONCEPT">
              <MainButton
                onClick={() => setReopenDialogOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                Reopen for amendment
              </MainButton>
            </EventActionGuard>
          ) : null}
        </div>
      ) : null}
      {eventId ? (
        <ReopenConceptDialog
          eventId={eventId}
          onConfirm={(reason) =>
            reopenConcept.mutate(
              { eventId, reason },
              { onSuccess: () => setReopenDialogOpen(false) },
            )
          }
          onOpenChange={setReopenDialogOpen}
          open={reopenDialogOpen}
          reopening={reopenConcept.isPending}
        />
      ) : null}
      {reopenConcept.isError ? (
        <p className="mb-4 text-sm text-danger">
          {getApiErrorMessage(
            reopenConcept.error,
            "Unable to reopen the concept.",
          )}
        </p>
      ) : null}
      {snapshotQuery.data?.overview ? (
        <UnderstandingFactStrip overview={snapshotQuery.data.overview} />
      ) : null}
      {planId && understandingQuery.data ? (
        <div className="mb-8">
          <EventActionGuard
            eventId={eventId}
            action="EDIT_CONCEPT"
            fallback={
              <ReadOnlyNotice>
                Concept review actions are restricted to planners with Concept
                governance access.
              </ReadOnlyNotice>
            }
          >
            <BriefUnderstandingReviewPanel
              allChaptersConfirmed={
                (understandingQuery.data.confirmedChapters ?? []).length >=
                UNDERSTANDING_CHAPTER_COUNT
              }
              clientContacts={snapshotQuery.data?.overview.clientContacts ?? []}
              confirmedUnedited={understandingQuery.data.status === "CONFIRMED"}
              eventId={eventId}
              latestVersionNumber={understandingQuery.data.latestVersionNumber}
              planId={planId}
            />
          </EventActionGuard>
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
            <MainButton
              variant="outline"
              size="sm"
              onClick={() => understandingQuery.refetch()}
            >
              Retry
            </MainButton>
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
            <MainButton
              href={`/events/${eventId}/concept/brief`}
              size="sm"
              variant="outline"
            >
              <Icon className="mr-2 size-4" name="Upload" />
              Go to the Brief
            </MainButton>
          </EmptyContent>
        </Empty>
      ) : understandingQuery.data ? (
        <BriefUnderstandingDocument
          clientContacts={snapshotQuery.data?.overview.clientContacts}
          locked={conceptLocked}
          planId={planId}
          provenance={provenance}
          understanding={understandingQuery.data}
          readOnly={!canEditConcept}
        />
      ) : null}
    </article>
  );
}

/** Compatibility wrapper for callers outside the canonical Brief route. */
export function UnderstandingView() {
  return (
    <DesignShell active="concept">
      <UnderstandingContent />
    </DesignShell>
  );
}
