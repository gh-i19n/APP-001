"use client";

import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { cn } from "@eventorch/ui/lib/utils";
import {
  ActionMenuRoot,
  ActionMenuContent,
  ActionMenuItem,
  ActionMenuTrigger,
} from "@eventorch/ui/components/menu-composition";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { useParams } from "next/navigation";
import { useState } from "react";
// Still needed for the query-failure empty state below: a page that failed to
// load needs a persistent explanation in place of its content, not a toast.
import {
  BriefUnderstandingDocument,
  BriefUnderstandingReviewPanel,
  UNDERSTANDING_CHAPTER_COUNT,
} from "@/features/concept/components/brief-understanding-document";
import { ReopenConceptDialog } from "@/features/concept/components/reopen-concept-dialog";
import { UnderstandingFactStrip } from "@/features/concept/components/understanding-fact-strip";
import {
  useBriefUnderstanding,
  useExportBriefUnderstandingMutation,
  useFieldMetadata,
} from "@/features/concept/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  EventActionGuard,
  ReadOnlyNotice,
} from "@/features/event-workspace/components/event-permission-guard";
import {
  useEventAuthorization,
  useReopenConceptMutation,
} from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { getApiErrorMessage } from "@/infrastructure/services/api-error-message";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { buildProvenanceBySection } from "@eventorch/event-documents/components/brief-understanding-provenance";
import { PageContainer } from "@eventorch/ui/components/page-container";

const understandingStatusLabel: Record<string, string> = {
  DRAFT: "Draft",
  UNDER_REVIEW: "Under review",
  CHANGES_REQUESTED: "Changes requested",
  CONFIRMED: "Confirmed",
};

interface UnderstandingContentProps {
  readonly embedded?: boolean;
  readonly showReviewPanel?: boolean;
  readonly onUploadBrief?: () => void;
  /** Status content shown in the chapter navigation column. */
  readonly metaContent?: React.ReactNode;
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

  /** Downloads the current interpreted baseline in the planner's chosen format. */
  async function handleExport(format: "pdf" | "docx") {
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
      feedback.success("Brief Understanding exported");
    } catch (error) {
      feedback.error(error, "Unable to export the Brief Understanding.");
    }
  }

  /** Shares the current Brief URL, falling back to copying it for browsers without a native share sheet. */
  async function handleShare() {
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
      feedback.errorMessage("Unable to share this brief.");
    }
  }

  if (!planId) return null;

  return (
    <div className={cn("relative")}>
      <ActionMenuRoot>
        <ActionMenuTrigger asChild>
          <ActionButton
            ariaLabel="Share and download"
            className={cn("size-9")}
            isDisabled={exportMutation.isPending}
            size="icon"
            title="Share and download"
            type="button"
            variant="ghost"
          >
            <Icon name="MoreHorizontal" size={16} />
          </ActionButton>
        </ActionMenuTrigger>
        <ActionMenuContent align="end">
          <ActionMenuItem onSelect={handleShare}>
            <Icon name="Copy" size={14} />
            Share
          </ActionMenuItem>
          <ActionMenuItem onSelect={() => handleExport("pdf")}>
            <Icon name="DocumentDownload" size={14} />
            Download as PDF
          </ActionMenuItem>
          <ActionMenuItem onSelect={() => handleExport("docx")}>
            <Icon name="DocumentDownload" size={14} />
            Download as DOCX
          </ActionMenuItem>
        </ActionMenuContent>
      </ActionMenuRoot>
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
  showReviewPanel = true,
  onUploadBrief,
  metaContent,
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
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "EDIT_CONCEPT",
  );
  const canApprovePlan = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "APPROVE_PLAN",
  );
  const reopenConcept = useReopenConceptMutation(eventId);
  const [reopenDialogOpen, setReopenDialogOpen] = useState(false);

  return (
    <article
      className={cn("mx-auto w-full", embedded ? "pb-4 pt-0" : "")}
      id="brief-understanding"
    >
      <div
        className={cn(
          embedded
            ? "hidden"
            : "mb-8 flex flex-wrap items-start justify-between gap-4",
        )}
      >
        {!embedded ? (
          <div>
            <>
              <p
                className={cn(
                  "text-xs font-semibold uppercase tracking-widest text-primary",
                )}
              >
                Concept
              </p>
              <div className={cn("mt-1 flex flex-wrap items-center gap-2.5")}>
                <h1
                  className={cn(
                    "font-sans text-3xl font-semibold text-foreground",
                  )}
                >
                  Brief Understanding
                </h1>
                {understandingQuery.data ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-semibold text-success",
                    )}
                  >
                    <Icon name="TickCircle" size={13} />
                    {understandingStatusLabel[understandingQuery.data.status]}
                  </span>
                ) : null}
              </div>
              <p
                className={cn(
                  "mt-1 max-w-2xl text-sm leading-relaxed text-foreground-muted",
                )}
              >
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
        <div
          className={cn(
            "mb-8 flex flex-wrap items-center gap-3 rounded-xl bg-surface-subtle p-4 border border-border",
          )}
        >
          <Icon
            className={cn("shrink-0 text-foreground-muted")}
            name="TaskSquare"
            size={15}
          />
          <p className={cn("m-0 flex-1 text-sm text-foreground-muted")}>
            <span className={cn("font-medium text-foreground")}>
              Concept approved &amp; locked.
            </span>{" "}
            The client approved this brief. Reopen the Concept to make changes;
            the client will need to approve it again.
          </p>
          {eventId ? (
            <EventActionGuard eventId={eventId} action="EDIT_CONCEPT">
              <ActionButton
                onClick={() => setReopenDialogOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                Reopen for amendment
              </ActionButton>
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
              {
                onSuccess: () => {
                  setReopenDialogOpen(false);
                  feedback.success("Concept reopened for amendment");
                },
                onError: (error) =>
                  feedback.error(error, "Unable to reopen the concept."),
              },
            )
          }
          onOpenChange={setReopenDialogOpen}
          open={reopenDialogOpen}
          reopening={reopenConcept.isPending}
        />
      ) : null}
      {/* The event home owns the facts when this document is embedded. */}
      {!embedded && snapshotQuery.data?.overview ? (
        <UnderstandingFactStrip overview={snapshotQuery.data.overview} />
      ) : null}
      {showReviewPanel && planId && understandingQuery.data ? (
        <div className={cn("mb-8")}>
          <EventActionGuard
            eventId={eventId}
            action="APPROVE_PLAN"
            fallback={
              <ReadOnlyNotice>
                Brief confirmation is restricted to planners with approval
                authority.
              </ReadOnlyNotice>
            }
          >
            <BriefUnderstandingReviewPanel
              allChaptersConfirmed={
                (understandingQuery.data.confirmedChapters ?? []).length >=
                UNDERSTANDING_CHAPTER_COUNT
              }
              clientContacts={snapshotQuery.data?.overview.clientContacts ?? []}
              alreadyConfirmed={understandingQuery.data.status === "CONFIRMED"}
              eventId={eventId}
              latestVersionNumber={understandingQuery.data.latestVersionNumber}
              planId={planId}
            />
          </EventActionGuard>
        </div>
      ) : null}
      {understandingQuery.isLoading || snapshotQuery.isLoading ? (
        <LoadingSkeleton className={cn("h-64 w-full rounded-lg")} />
      ) : snapshotQuery.isError ? (
        <EmptyState
          icon={<Icon name="DocumentText" />}
          title="Could not load this event brief"
          description="Try again to continue reviewing it."
          actions={
            <ActionButton
              type="button"
              onClick={() => snapshotQuery.refetch()}
              size="sm"
              variant="outline"
            >
              Retry
            </ActionButton>
          }
        />
      ) : understandingQuery.isError ? (
        <EmptyState
          icon={<Icon name="DocumentText" />}
          title="Unable to load the Brief Understanding"
          description={getApiErrorMessage(
            understandingQuery.error,
            "An unexpected error occurred while loading the Brief Understanding.",
          )}
          actions={
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => understandingQuery.refetch()}
            >
              Retry
            </ActionButton>
          }
        />
      ) : understandingQuery.data == null && eventId ? (
        <EmptyState
          icon={<Icon name="ClipboardText" />}
          title="No brief understanding yet"
          description={
            canEditConcept && !conceptLocked
              ? "Add the client brief to start reviewing it."
              : "No client brief has been added yet."
          }
          actions={
            canEditConcept && !conceptLocked ? (
              <ActionButton
                type="button"
                href={
                  onUploadBrief ? undefined : `/events/${eventId}/concept/brief`
                }
                onClick={onUploadBrief}
                size="sm"
                variant="primary"
              >
                <Icon className={cn("mr-2 size-4")} name="DocumentUpload" />
                Upload brief
              </ActionButton>
            ) : undefined
          }
        />
      ) : understandingQuery.data ? (
        <BriefUnderstandingDocument
          showOutline={!embedded}
          locked={conceptLocked}
          planId={planId}
          provenance={provenance}
          understanding={understandingQuery.data}
          canConfirmChapters={canApprovePlan}
          readOnly={!canEditConcept}
          metaContent={metaContent}
        />
      ) : null}
    </article>
  );
}

/** Compatibility wrapper for callers outside the canonical Brief route. */
export function UnderstandingView() {
  return (
    <DesignShell active="concept">
      <PageContainer as="section" className="lg:pb-24 lg:pt-12">
        <UnderstandingContent />
      </PageContainer>
    </DesignShell>
  );
}
