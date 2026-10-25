"use client";
import { BigIdeaRegenerationSection } from "./big-idea-regeneration-section";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";

import { EmptyState } from "@eventorch/ui/components/empty-state";

import { AppDialog } from "@eventorch/ui/components/app-dialog";

import { ActionButton } from "@eventorch/ui/components/action-button";

import { Icon } from "@eventorch/icons";

import type { AnyIconName } from "@eventorch/icons";

import { cn } from "@eventorch/ui/lib/utils";

import { useEffect, useState } from "react";

import { createPortal } from "react-dom";

import { useParams } from "next/navigation";

import Link from "next/link";

import { feedback } from "@/infrastructure/services/feedback";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@eventorch/ui/primitives/dropdown-menu";

import { ShareForReviewFlow } from "@/features/concept/components/share-for-review-flow";

import type {
  BigIdeaStatus,
  EventBigIdea,
} from "@eventorch/api/contracts/corporate-planning";

import {
  BigIdeaApplicationGuideEditor,
  BigIdeaAudienceEditor,
  BigIdeaStrategicFoundationEditor,
  BigIdeaSummaryEditor,
  BigIdeaVisualDirectionEditor,
} from "@/features/concept/components/big-idea-editors";

import {
  useBigIdea,
  useBigIdeaReviewStatus,
  useBriefAttempt,
  useBriefUnderstanding,
  useCreateBigIdeaReviewLinkMutation,
  useExportBigIdeaMutation,
  useGenerateBigIdeaMutation,
  useObjectives,
  usePlanningIssues,
  useRetryBigIdeaReviewDeliveryMutation,
} from "@/features/concept/hooks/use-planning";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";

import type { ClientContact } from "@eventorch/api/contracts/corporate-planning";

import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";

import { canEventAction } from "@eventorch/api/access/event-authorization";

import { countUnsettledBriefQuestions } from "@/features/concept/utilities/brief-questions";
import {
  BigIdeaBlueprintCard as SharedBigIdeaBlueprintCard,
  StatusBadge,
} from "@eventorch/event-documents/big-idea-document";
import type { ComponentProps } from "react";

/** Presents persistent review state as toolbar metadata rather than an alert. */
function ReviewStateSummary({
  description,
  icon,
  title,
  tone,
}: {
  readonly description: string;
  readonly icon: AnyIconName;
  readonly title: string;
  readonly tone: "success" | "warning" | "info";
}) {
  return (
    <div className={cn("flex min-w-0 items-start gap-3")}>
      <Icon
        className={cn(
          "mt-0.5",
          tone === "success"
            ? "text-success"
            : tone === "info"
              ? "text-info-blue"
              : "text-warning",
        )}
        name={icon}
        size={16}
      />
      <div className={cn("min-w-0")}>
        <p className={cn("m-0 text-sm font-semibold text-foreground")}>
          {title}
        </p>
        <p
          className={cn(
            "m-0 mt-1 text-xs leading-relaxed text-foreground-muted",
          )}
        >
          {description}
        </p>
      </div>
    </div>
  );
}

/**
 * Owns the client-approval area, including current review evidence and the
 * repository-standard guided dispatch journey for sending the idea externally.
 */
function BigIdeaReviewPanel({
  planId,
  bigIdeaStatus,
  clientContacts,
  eventId,
  conceptLocked = false,
  canShare = false,
}: {
  readonly planId?: string;
  readonly bigIdeaStatus: BigIdeaStatus | null;
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly eventId?: string;
  readonly conceptLocked?: boolean;
  readonly canShare?: boolean;
}) {
  const reviewQuery = useBigIdeaReviewStatus(planId);
  const createReviewMutation = useCreateBigIdeaReviewLinkMutation(planId);
  const retryDeliveryMutation = useRetryBigIdeaReviewDeliveryMutation(planId);
  const review = reviewQuery.data;
  const contacts = clientContacts ?? [];
  const pendingRecipients =
    review?.recipients.filter(
      (recipient) =>
        recipient.status === "PENDING" &&
        !recipient.expired &&
        recipient.deliveryStatus === "SENT",
    ) ?? [];
  const failedRecipients =
    review?.recipients.filter(
      (recipient) =>
        recipient.status === "PENDING" &&
        !recipient.expired &&
        recipient.deliveryStatus !== "SENT",
    ) ?? [];
  const approvedCount =
    review?.recipients.filter((recipient) => recipient.status === "APPROVED")
      .length ?? 0;
  const changeRequests =
    review?.recipients.filter(
      (recipient) => recipient.status === "CHANGES_REQUESTED",
    ) ?? [];

  if (conceptLocked || bigIdeaStatus === "APPROVED") {
    return (
      <InlineNotice
        icon={<Icon name="TickCircle" size={16} />}
        title={
          conceptLocked ? "Concept approved and locked" : "Big Idea approved"
        }
        tone="success"
      >
        {conceptLocked
          ? "This direction is part of the signed Concept baseline."
          : "Client-approved direction. Regenerating starts a new approval cycle."}
      </InlineNotice>
    );
  }

  if (reviewQuery.isLoading) {
    return (
      <div
        className={cn(
          "px-4 py-3 rounded-lg border border-border text-xs text-foreground-muted",
        )}
      >
        Loading review status...
      </div>
    );
  }

  if (reviewQuery.isError) {
    return (
      <InlineNotice
        icon={<Icon name="Warning2" size={16} />}
        title="Review status is unavailable"
        tone="warning"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span>We could not verify whether a review is already active.</span>
          <ActionButton
            onClick={() => void reviewQuery.refetch()}
            size="sm"
            type="button"
            variant="outline"
          >
            Retry
          </ActionButton>
        </div>
      </InlineNotice>
    );
  }

  const activeReview = bigIdeaStatus === "UNDER_REVIEW" && review != null;
  const expiredReview =
    activeReview &&
    review.recipients.some(
      (recipient) => recipient.status === "PENDING" && recipient.expired,
    );
  const updatedSinceReview =
    bigIdeaStatus === "GENERATED" &&
    review != null &&
    review.recipients.some((recipient) => recipient.status === "PENDING");
  const failedEmails = failedRecipients
    .map((recipient) => recipient.clientEmail)
    .filter((email): email is string => Boolean(email));

  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-lg bg-surface-subtle px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6",
      )}
    >
      <div className="min-w-0 flex-1">
        {expiredReview ? (
          <ReviewStateSummary
            description="A review link expired before every recipient responded. Send a new request to continue."
            icon="Clock"
            title="Review request expired"
            tone="warning"
          />
        ) : failedRecipients.length > 0 && activeReview ? (
          <ReviewStateSummary
            description={`Delivery is unconfirmed for ${formatRecipientNames(failedRecipients)}. ${approvedCount} of ${review?.recipients.length ?? 0} approved.`}
            icon="Danger"
            title="Check review delivery"
            tone="warning"
          />
        ) : pendingRecipients.length > 0 &&
          activeReview &&
          changeRequests.length === 0 ? (
          <ReviewStateSummary
            description={`${approvedCount} of ${review?.recipients.length ?? 0} approved · Waiting for ${formatRecipientNames(pendingRecipients)}.`}
            icon="Info"
            title="Awaiting client review"
            tone="info"
          />
        ) : updatedSinceReview ? (
          <ReviewStateSummary
            description="The Big Idea changed after the last request. Pending responses can no longer be submitted."
            icon="Refresh"
            title="Share the updated direction"
            tone="warning"
          />
        ) : null}
        {changeRequests.length > 0 ? (
          <InlineNotice
            icon={<Icon name="Warning2" size={14} />}
            title="Client changes requested"
            tone="warning"
          >
            <div className={cn("mt-2 space-y-2")}>
              {changeRequests.map((recipient) => (
                <div key={recipient.clientEmail ?? recipient.clientName}>
                  <div className={cn("text-xs font-medium text-foreground")}>
                    {recipient.clientName || recipient.clientEmail}
                  </div>
                  {recipient.clientComment ? (
                    <p
                      className={cn(
                        "text-xs leading-normal text-foreground-muted m-0 mt-0.5",
                      )}
                    >
                      {recipient.clientComment}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </InlineNotice>
        ) : null}
        {!review ||
        (!activeReview &&
          !updatedSinceReview &&
          changeRequests.length === 0) ? (
          <p className="m-0 text-sm text-foreground-muted">
            {canShare
              ? "Share this direction when it is ready for the client to approve."
              : "This direction has not been sent for client review."}
          </p>
        ) : null}
      </div>
      {canShare ? (
        <div className={cn("flex shrink-0 flex-col gap-2 sm:items-end")}>
          {failedEmails.length > 0 && activeReview && !expiredReview ? (
            <ActionButton
              isDisabled={retryDeliveryMutation.isPending}
              onClick={() =>
                retryDeliveryMutation.mutate(
                  {
                    batchId: review?.batchId ?? "",
                    clientEmails: failedEmails,
                  },
                  {
                    onSuccess: (result) => {
                      if (result.failedRecipients.length > 0)
                        feedback.error(
                          "Some invitations still could not be delivered.",
                        );
                      else feedback.success("Invitations sent");
                    },
                    onError: (error) =>
                      feedback.error(error, "Could not retry delivery."),
                  },
                )
              }
              size="sm"
              type="button"
              variant="outline"
            >
              <Icon name="Refresh" size={14} /> Retry undelivered invitations
            </ActionButton>
          ) : null}
          {!activeReview || expiredReview ? (
            <ShareForReviewFlow
              clientContacts={contacts}
              disabled={!planId}
              decisionVerb="approve"
              eventId={eventId}
              isSending={createReviewMutation.isPending}
              onSend={(emails) => createReviewMutation.mutateAsync([...emails])}
              onRetryFailed={(batchId, emails) =>
                retryDeliveryMutation.mutateAsync({
                  batchId,
                  clientEmails: emails,
                })
              }
              subjectDescription="Share the Big Idea with the client stakeholders responsible for approving the creative direction."
              subjectNoun="Big Idea"
              triggerClassName={cn("w-full sm:w-auto")}
              triggerLabel={
                review
                  ? "Send new review request"
                  : "Share with client for approval"
              }
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Formats review recipients into concise human-readable approval evidence. */
function formatRecipientNames(
  recipients: readonly {
    clientName: string | null;
    clientEmail: string | null;
  }[],
): string {
  return recipients
    .map((recipient) => recipient.clientName || recipient.clientEmail)
    .filter(Boolean)
    .join(", ");
}

/** Presents the direction, its review state, and its document actions once. */
export function BigIdeaSection({
  onAddObjective,
}: {
  readonly onAddObjective?: () => void;
}) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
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
  const readOnly = conceptLocked || !canEditConcept;
  const [confirmRegenerateOpen, setConfirmRegenerateOpen] = useState(false);

  const bigIdeaQuery = useBigIdea(planId);
  const understandingQuery = useBriefUnderstanding(planId);
  const objectivesQuery = useObjectives(planId);
  const planningIssuesQuery = usePlanningIssues(eventId);
  const briefAttemptQuery = useBriefAttempt(eventId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;
  const hasConfirmedBrief = Boolean(
    understandingQuery.data?.latestConfirmedVersionId,
  );
  const briefHasNewEdits =
    hasConfirmedBrief && understandingQuery.data?.status !== "CONFIRMED";
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0;
  const unresolvedBriefIssueCount = countUnsettledBriefQuestions(
    planningIssuesQuery.data ?? [],
  );
  const hasUnresolvedBriefIssues = unresolvedBriefIssueCount > 0;
  const briefIssuesChecked =
    planningIssuesQuery.isSuccess && !hasUnresolvedBriefIssues;
  const prerequisitesReady =
    hasConfirmedBrief &&
    hasObjectives &&
    briefIssuesChecked &&
    briefAttemptQuery.isSuccess &&
    !briefAttemptQuery.data?.active;

  /** Starts Big Idea generation only after the visible prerequisite checks pass. */
  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success("Big Idea generated"),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          "Failed to generate the Big Idea. Check AI configuration.",
        ),
    });
  }

  /** Exports the approved or in-progress Big Idea in the format the planner chose. */
  async function handleExport(format: "pdf" | "docx") {
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `big-idea.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`);
    } catch (exportError) {
      feedback.error(exportError, "Export failed. Please try again.");
    }
  }

  if (snapshotQuery.isLoading || authorization.isLoading || isLoading) {
    return (
      <div className={cn("h-10 flex items-center")}>
        <span className={cn("text-xs text-foreground-muted")}>Loading…</span>
      </div>
    );
  }

  if (snapshotQuery.isError || authorization.isError || bigIdeaQuery.isError) {
    return (
      <InlineNotice
        icon={<Icon name="Warning2" size={16} />}
        title="Could not load the Big Idea"
        tone="warning"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span>Your work has not changed. Try loading it again.</span>
          <ActionButton
            onClick={() => {
              void snapshotQuery.refetch();
              void authorization.refetch();
              void bigIdeaQuery.refetch();
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            Retry
          </ActionButton>
        </div>
      </InlineNotice>
    );
  }

  if (!planId) {
    return (
      <EmptyState
        icon={<Icon name="Danger" size={20} />}
        title="Planning workspace unavailable"
        description="Open the event overview or ask the lead planner to check this event’s planning setup."
      />
    );
  }

  if (isGenerating && !bigIdea) {
    return (
      <div
        className={cn(
          "mt-4 rounded-2xl bg-surface px-5 py-8 text-center border border-border sm:px-8 sm:py-10",
        )}
      >
        <div
          className={cn(
            "inline-flex items-center gap-2 text-foreground-muted text-sm",
          )}
        >
          <span
            className={cn(
              "inline-block w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin",
            )}
          />
          Crafting your Big Idea…
        </div>
        <p className={cn("text-xs text-foreground-muted mt-2 m-0")}>
          The strategy engine is analysing your brief. This takes 15–45 seconds.
        </p>
      </div>
    );
  }

  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  );
  const hasStaleBlueprintAttempt = bigIdea != null && !hasBlueprintContent;

  if (!bigIdea || !hasBlueprintContent) {
    const blocked =
      readOnly ||
      !prerequisitesReady ||
      understandingQuery.isError ||
      objectivesQuery.isError ||
      planningIssuesQuery.isError;

    return (
      <EmptyState
        className="h-full rounded-xl border border-border bg-surface px-6 py-8 md:px-10 md:py-12"
        icon={
          <Icon
            className={cn(
              hasStaleBlueprintAttempt ? "text-warning" : "text-primary",
            )}
            name={hasStaleBlueprintAttempt ? "Danger" : "MagicStar"}
            size={20}
          />
        }
        title={
          hasStaleBlueprintAttempt
            ? "Generation incomplete — regenerate to try again"
            : "Generate the Big Idea"
        }
        description={
          hasStaleBlueprintAttempt
            ? "A previous generation attempt completed but returned no content. This usually indicates a transient AI response issue. Regenerate to try again — your event brief data is intact."
            : "Create one clear idea that brings the event together, from the opening keynote to what happens afterward."
        }
        actions={
          <>
            <ActionButton
              className={cn("w-full justify-center sm:w-auto")}
              type="button"
              variant="primary"
              size="sm"
              icon={<Icon name="MagicStar" size={14} />}
              isLeftIconVisible
              isDisabled={!planId || blocked}
              onClick={handleGenerate}
            >
              {hasStaleBlueprintAttempt
                ? "Regenerate"
                : "Generate the Big Idea"}
            </ActionButton>
            {conceptLocked ? (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                Concept is approved and locked. Reopen Concept Approval before
                changing the Big Idea.
              </p>
            ) : !canEditConcept ? (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                You have read-only access to the Big Idea. Concept governance
                must make changes.
              </p>
            ) : briefAttemptQuery.data?.active ? (
              <p className="m-0 text-xs text-foreground-muted">
                Wait for the updated brief to finish processing before
                generating the Big Idea.
              </p>
            ) : briefAttemptQuery.isError ? (
              <p className="m-0 text-xs text-foreground-muted">
                Could not check brief processing. Reload this page and try
                again.
              </p>
            ) : planningIssuesQuery.isError ? (
              <p className="m-0 text-xs text-foreground-muted">
                Could not check the Brief for contradictions. Reload this page
                and try again.
              </p>
            ) : planningIssuesQuery.isLoading ? (
              <p className="m-0 text-xs text-foreground-muted">
                Checking the Brief for unresolved contradictions…
              </p>
            ) : hasUnresolvedBriefIssues ? (
              <p className="m-0 text-xs text-foreground-muted">
                Resolve {unresolvedBriefIssueCount} brief{" "}
                {unresolvedBriefIssueCount === 1
                  ? "contradiction"
                  : "contradictions"}{" "}
                before generating the Big Idea.
              </p>
            ) : understandingQuery.isError || objectivesQuery.isError ? (
              <p className="m-0 text-xs text-foreground-muted">
                Could not check the brief or objectives. Reload this page and
                try again.
              </p>
            ) : !hasConfirmedBrief ? (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                Confirm the Brief Understanding at least once first —{" "}
                <Link
                  className={cn(
                    "font-medium text-link underline underline-offset-4",
                  )}
                  href={`/events/${eventId}/concept/brief#brief-understanding`}
                >
                  review it here
                </Link>
                .
              </p>
            ) : !hasObjectives && onAddObjective ? (
              <p className={cn("m-0 text-xs text-foreground-muted")}>
                Add at least one planning objective first —{" "}
                <button
                  className={cn(
                    "font-medium text-link underline underline-offset-4",
                  )}
                  onClick={onAddObjective}
                  type="button"
                >
                  add one now
                </button>
                .
              </p>
            ) : null}
          </>
        }
      />
    );
  }

  const shareAction = (
    <BigIdeaReviewPanel
      bigIdeaStatus={bigIdea.status}
      clientContacts={snapshotQuery.data?.overview.clientContacts}
      eventId={eventId}
      planId={planId}
      conceptLocked={conceptLocked}
      canShare={canApprovePlan && !conceptLocked && !isGenerating}
    />
  );

  // The document's own maintenance actions — Regenerate plus the export
  // overflow — which live in the blueprint toolbar, not the page header.
  const maintenanceActions = (
    <span
      className={cn("flex w-full items-center justify-end gap-2 sm:w-auto")}
    >
      {!readOnly && (
        <ActionButton
          className={cn("w-full sm:w-auto")}
          isDisabled={isGenerating || !prerequisitesReady}
          onClick={() => setConfirmRegenerateOpen(true)}
          size="sm"
          type="button"
          variant="primaryOutline"
        >
          <Icon
            className={cn("mr-1.5", isGenerating && "animate-spin")}
            name={isGenerating ? "Refresh2" : "Refresh"}
            size={15}
          />
          {isGenerating ? "Regenerating…" : "Regenerate"}
        </ActionButton>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <ActionButton
            ariaLabel="Download"
            className={cn("size-8 shrink-0")}
            isDisabled={exportMutation.isPending}
            size="icon"
            title="Download"
            type="button"
            variant="ghost"
          >
            <Icon name="MoreHorizontal" size={16} />
          </ActionButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => handleExport("pdf")}>
            <Icon name="DocumentDownload" size={14} />
            Download as PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => handleExport("docx")}>
            <Icon name="DocumentDownload" size={14} />
            Download as DOCX
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );

  return (
    <div className={cn("flex flex-col gap-5")}>
      {briefHasNewEdits ? (
        <InlineNotice
          icon={<Icon name="Info" size={16} />}
          title="The brief has newer edits"
          tone="info"
        >
          This direction can use the current brief draft. Review those edits
          before sharing it with the client.
        </InlineNotice>
      ) : null}
      {bigIdea.status === "UNDER_REVIEW" && !readOnly ? (
        <p className="m-0 text-xs text-foreground-muted">
          Editing or regenerating this direction will close the current review.
          Share the updated version when it is ready.
        </p>
      ) : null}
      {isGenerating ? (
        <InlineNotice
          icon={<Icon name="Info" size={16} />}
          title="Regenerating the Big Idea"
          tone="info"
        >
          The current version remains available while the new direction is
          prepared.
        </InlineNotice>
      ) : null}
      {shareAction}
      <BigIdeaBlueprintCard
        actions={maintenanceActions}
        bigIdea={bigIdea}
        planId={planId}
        readOnly={readOnly}
      />
      <AppDialog
        open={confirmRegenerateOpen}
        onOpenChange={setConfirmRegenerateOpen}
        title="Regenerate the Big Idea?"
        description="The current working direction will be replaced. Approved versions remain in history."
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              onClick={() => setConfirmRegenerateOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </ActionButton>
            <ActionButton
              onClick={() => {
                setConfirmRegenerateOpen(false);
                handleGenerate();
              }}
              type="button"
              variant="primary"
            >
              Regenerate
            </ActionButton>
          </div>
        }
      >
        <p className="m-0 text-sm text-foreground-muted">
          If clients are reviewing this direction, their pending requests will
          no longer accept responses. You will need to share the new version.
        </p>
      </AppDialog>
    </div>
  );
}

// ---- full-screen blueprint modal ----

/** Opens the complete dossier from compact contexts without duplicating data. */
function BigIdeaModal({
  open,
  onOpenChange,
  bigIdea,
  planId,
  clientContacts,
  eventId,
  readOnly,
  conceptLocked,
  canShare,
  onGenerate,
  isGenerating,
  onExport,
  isExporting,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly bigIdea: EventBigIdea;
  readonly planId: string | undefined;
  readonly clientContacts?: ReadonlyArray<ClientContact>;
  readonly eventId?: string;
  readonly readOnly: boolean;
  readonly conceptLocked: boolean;
  readonly canShare: boolean;
  readonly onGenerate: () => void;
  readonly isGenerating: boolean;
  readonly onExport: (format: "pdf" | "docx") => void;
  readonly isExporting: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("keydown", handler);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return createPortal(
    <div className={cn("fixed inset-0 z-50")}>
      {/* blur backdrop — purely visual */}
      <div
        className={cn(
          "absolute inset-0 bg-overlay/20 backdrop-blur-md pointer-events-none",
        )}
      />
      {/* click-to-close layer + panel centering */}
      <div
        className={cn(
          "absolute inset-0 flex items-start justify-center overflow-y-auto p-4 sm:p-6 lg:p-10",
        )}
        onClick={() => onOpenChange(false)}
      >
        {/* panel — scrolls natively; no Radix scroll-lock interference */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Big Idea"
          className={cn(
            "hide-scrollbar relative max-h-full w-full overflow-y-auto rounded-2xl border border-border bg-surface pb-6 sm:max-w-4xl sm:pb-8",
          )}
          onClick={(e) => e.stopPropagation()}
        >
          {/* sticky header — sticks inside the panel's own scroll container */}
          <div
            className={cn(
              "sticky top-0 z-10 flex min-h-14 items-center gap-2 bg-surface px-4 py-3 sm:gap-3 sm:rounded-t-2xl sm:px-6 sm:py-4",
            )}
          >
            <Icon
              name="MagicStar"
              size={14}
              className={cn("text-primary shrink-0")}
            />
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-sm font-semibold text-foreground",
              )}
            >
              The Big Idea
            </span>
            <div className={cn("hidden sm:block")}>
              <StatusBadge status={bigIdea.status} />
            </div>
            <div className={cn("flex items-center gap-2")}>
              <ActionButton
                type="button"
                variant="ghost"
                size="icon"
                isIconOnly
                ariaLabel="Close"
                icon={<Icon name="CloseCircle" size={15} />}
                onClick={() => onOpenChange(false)}
                className={cn(
                  "rounded-md p-1.5 text-foreground-muted shadow-none hover:bg-surface-hover hover:text-foreground",
                )}
              />
            </div>
          </div>

          <BigIdeaBlueprintCard
            className={cn(
              "mt-0 rounded-none border-x-0 border-t-0 sm:mx-5 sm:mt-5 sm:rounded-xl sm:border",
            )}
            bigIdea={bigIdea}
            planId={planId}
            readOnly={readOnly}
            onRegenerate={onGenerate}
            isRegenerating={isGenerating}
            onExport={onExport}
            isExporting={isExporting}
          />
          <div className={cn("px-4 pt-4 sm:px-5")}>
            <BigIdeaReviewPanel
              planId={planId}
              bigIdeaStatus={bigIdea.status}
              clientContacts={clientContacts}
              eventId={eventId}
              conceptLocked={conceptLocked}
              canShare={canShare}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ---- sidebar entry card ----

/**
 * Provides the compact legacy/sidebar entry point while reusing the canonical
 * blueprint, generation prerequisites, review journey, and export behavior.
 */
export function BigIdeaSidebarCard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const authorization = useEventAuthorization(eventId);
  const access = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canEditConcept = canEventAction(access, "EDIT_CONCEPT");

  const bigIdeaQuery = useBigIdea(planId);
  const understandingQuery = useBriefUnderstanding(planId);
  const objectivesQuery = useObjectives(planId);
  const generateMutation = useGenerateBigIdeaMutation(planId);
  const exportMutation = useExportBigIdeaMutation(planId);
  const [modalOpen, setModalOpen] = useState(false);

  const bigIdea = bigIdeaQuery.data;
  const isLoading = bigIdeaQuery.isLoading;
  const isGenerating = generateMutation.isPending;
  const understandingConfirmed = Boolean(
    understandingQuery.data?.latestConfirmedVersionId,
  );
  const hasObjectives = (objectivesQuery.data?.length ?? 0) > 0;
  const hasBlueprintContent = !!(
    bigIdea?.bigIdea ||
    bigIdea?.businessObjective ||
    bigIdea?.theme
  );

  function handleGenerate() {
    generateMutation.mutate(undefined, {
      onSuccess: () => feedback.success("Big Idea generated"),
      onError: (mutationError) =>
        feedback.error(
          mutationError,
          "Failed to generate. Check AI configuration.",
        ),
    });
  }

  async function handleExport(format: "pdf" | "docx") {
    try {
      const blob = await exportMutation.mutateAsync(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `big-idea.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      feedback.success(`Big Idea exported as ${format.toUpperCase()}`);
    } catch (exportError) {
      feedback.error(exportError, "Export failed. Please try again.");
    }
  }

  return (
    <>
      <div
        className={cn(
          "bg-inverse-surface border border-inverse-muted/20 rounded-lg overflow-hidden",
        )}
      >
        {/* header row */}
        <div className={cn("flex items-center justify-between px-4 py-3")}>
          <div className={cn("flex items-center gap-2")}>
            <Icon name="MagicStar" size={13} className={cn("text-primary")} />
            <span
              className={cn(
                "text-xs font-semibold text-inverse-foreground tracking-wider",
              )}
            >
              The Big Idea
            </span>
          </div>
          {bigIdea && hasBlueprintContent && (
            <StatusBadge status={bigIdea.status} />
          )}
        </div>

        {/* body */}
        {isLoading ? (
          <div className={cn("px-4 py-3 text-xs text-inverse-muted")}>
            Loading…
          </div>
        ) : isGenerating ? (
          <div
            className={cn(
              "px-4 py-3 flex items-center gap-2 text-xs text-inverse-muted",
            )}
          >
            <span
              className={cn(
                "inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin",
              )}
            />
            Generating…
          </div>
        ) : bigIdea && hasBlueprintContent ? (
          <div className={cn("px-4 py-3.5")}>
            <p
              className={cn(
                "text-sm leading-snug text-inverse-foreground mb-3 line-clamp-3",
              )}
            >
              {bigIdea.bigIdea}
            </p>
            <ActionButton
              type="button"
              onClick={() => setModalOpen(true)}
              className={cn(
                "w-full justify-center rounded-md bg-primary py-1.5 text-xs font-medium text-primary-foreground shadow-none hover:bg-primary-hover",
              )}
            >
              View Big Idea
            </ActionButton>
          </div>
        ) : (
          <div className={cn("px-4 py-3.5")}>
            <p className={cn("text-xs text-inverse-muted leading-normal mb-3")}>
              Generate the strategic concept for this event.
            </p>
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              className={cn("w-full justify-center")}
              icon={<Icon name="MagicStar" size={13} />}
              isLeftIconVisible
              isDisabled={
                !planId ||
                conceptLocked ||
                !canEditConcept ||
                !understandingConfirmed ||
                !hasObjectives
              }
              onClick={handleGenerate}
            >
              Generate Big Idea
            </ActionButton>
            {conceptLocked ? (
              <p className={cn("text-xs text-inverse-muted mt-2 m-0")}>
                Concept is approved and locked.
              </p>
            ) : !understandingConfirmed ? (
              <p className={cn("text-xs text-inverse-muted mt-2 m-0")}>
                Confirm the Brief Understanding first.
              </p>
            ) : !hasObjectives ? (
              <p className={cn("text-xs text-inverse-muted mt-2 m-0")}>
                Add a planning objective first.
              </p>
            ) : null}
          </div>
        )}
      </div>

      {bigIdea && hasBlueprintContent ? (
        <BigIdeaModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          bigIdea={bigIdea}
          planId={planId}
          clientContacts={snapshotQuery.data?.overview.clientContacts}
          eventId={eventId}
          readOnly={conceptLocked || !canEditConcept}
          conceptLocked={conceptLocked}
          canShare={!conceptLocked && canEventAction(access, "APPROVE_PLAN")}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          onExport={handleExport}
          isExporting={exportMutation.isPending}
        />
      ) : null}
    </>
  );
}
export function BigIdeaBlueprintCard(
  properties: ComponentProps<typeof SharedBigIdeaBlueprintCard>,
) {
  return (
    <SharedBigIdeaBlueprintCard
      {...properties}
      editors={{
        regeneration: BigIdeaRegenerationSection,
        summary: BigIdeaSummaryEditor,
        strategicFoundation: BigIdeaStrategicFoundationEditor,
        audience: BigIdeaAudienceEditor,
        applicationGuide: BigIdeaApplicationGuideEditor,
        visualDirection: BigIdeaVisualDirectionEditor,
      }}
    />
  );
}
