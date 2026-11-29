"use client";

import { InlineNotice } from "@eventorch/ui/components/inline-notice";

import { ActionButton } from "@eventorch/ui/components/action-button";
import { ActionBanner } from "@eventorch/ui/components/action-banner";

import { cn } from "@eventorch/ui/lib/utils";

import { feedback } from "@/infrastructure/services/feedback";

import type { ClientContact } from "@eventorch/api/contracts/corporate-planning";

import {
  useBriefUnderstandingReviewStatus,
  useCreateBriefUnderstandingReviewLinkMutation,
} from "@/features/concept/hooks/use-planning";

import { useConfirmUnderstandingChapterMutation } from "@/features/concept/hooks/use-planning";

import { UnderstandingActionCard } from "@/features/concept/components/understanding-action-card";

import { ShareForReviewFlow } from "@/features/concept/components/share-for-review-flow";
import { DocumentHandoffIllustration } from "@eventorch/ui/illustrations/document-handoff-illustration";
import {
  BriefUnderstandingDocument as SharedBriefUnderstandingDocument,
  type BriefUnderstandingDocumentProperties,
} from "@eventorch/event-documents/brief-understanding-document";

export function BriefUnderstandingReviewPanel({
  clientContacts,
  eventId,
  planId,
  latestVersionNumber,
  allChaptersConfirmed = true,
  awaitingClientReview = false,
  alreadyConfirmed = false,
}: {
  readonly clientContacts: readonly ClientContact[];
  readonly eventId?: string;
  readonly planId: string;
  readonly latestVersionNumber: number;
  readonly allChaptersConfirmed?: boolean;
  /** True while the current brief version is awaiting a client decision. */
  readonly awaitingClientReview?: boolean;
  /** True when the current Understanding has already been confirmed. */
  readonly alreadyConfirmed?: boolean;
}) {
  const reviewQuery = useBriefUnderstandingReviewStatus(planId);
  const sendReview = useCreateBriefUnderstandingReviewLinkMutation(
    planId,
    eventId,
  );
  const recipients = reviewQuery.data?.recipients ?? [];
  const changes = recipients.filter(
    (recipient) => recipient.status === "CHANGES_REQUESTED",
  );

  if (reviewQuery.isLoading) return null;

  if (reviewQuery.isError) {
    return (
      <InlineNotice title="Client review status unavailable" tone="warning">
        <div className={cn("flex flex-wrap items-center gap-3")}>
          <span>
            We couldn’t check whether this brief has already been sent.
          </span>
          <ActionButton
            onClick={() => reviewQuery.refetch()}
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

  const changesNotice =
    changes.length > 0 ? (
      <InlineNotice
        id="client-review-status"
        title="Client changes requested"
        tone="warning"
      >
        <div>
          {changes.map((recipient) => (
            <div
              className={cn("mt-2")}
              key={recipient.clientEmail ?? recipient.clientName}
            >
              <div className={cn("text-xs font-medium text-foreground")}>
                {recipient.clientName || recipient.clientEmail}
              </div>
              <p className={cn("m-0 mt-0.5 text-xs text-foreground-muted")}>
                {recipient.clientComment}
              </p>
            </div>
          ))}
        </div>
      </InlineNotice>
    ) : null;

  if (alreadyConfirmed) {
    return changesNotice;
  }

  if (awaitingClientReview) {
    return (
      <InlineNotice
        id="client-review-status"
        role="status"
        title="Brief sent for client review"
        tone="info"
      >
        The current brief is with the client. Their approval or requested
        changes will appear here.
      </InlineNotice>
    );
  }

  // Keep the review action out of the way until each chapter has been checked.
  // A client's requested changes remain visible while the planner works.
  if (!allChaptersConfirmed) return changesNotice;

  return (
    <div className={cn("space-y-3")}>
      {changesNotice}
      <section aria-labelledby="client-confirmation-heading">
        <ActionBanner
          actions={
            <ShareForReviewFlow
              clientContacts={clientContacts}
              eventId={eventId}
              isSending={sendReview.isPending}
              onSend={async (emails) => {
                const result = await sendReview.mutateAsync([...emails]);
                const failedCount = result.failedRecipients.length;
                const sentCount = result.sentCount;
                if (failedCount === 0) {
                  feedback.success(
                    "Brief sent for client confirmation",
                    `Sent to ${sentCount} ${sentCount === 1 ? "client" : "clients"}.`,
                  );
                } else if (sentCount > 0) {
                  feedback.warning(
                    "Brief sent to some clients",
                    `${sentCount} sent; ${failedCount} could not be sent.`,
                  );
                } else {
                  feedback.errorMessage(
                    "Brief could not be sent",
                    `${failedCount} ${failedCount === 1 ? "client could" : "clients could"} not be sent the review link.`,
                  );
                }
                return result;
              }}
              subjectDescription="Choose who should receive a secure link to confirm this brief or request changes."
              triggerLabel={
                latestVersionNumber > 0
                  ? "Send revised brief for confirmation"
                  : "Send brief for confirmation"
              }
            />
          }
          description="All chapters are confirmed. Ask the client to check that the brief reflects their request."
          eyebrow="Next step"
          illustration={<DocumentHandoffIllustration />}
          title="Ready for client review"
          titleId="client-confirmation-heading"
        />
      </section>
    </div>
  );
}
export {
  BriefChapterProgress,
  BriefUnderstandingMeta,
  UNDERSTANDING_CHAPTER_COUNT,
} from "@eventorch/event-documents/brief-understanding-document";
export function BriefUnderstandingDocument(
  properties: BriefUnderstandingDocumentProperties,
) {
  const chapterMutation = useConfirmUnderstandingChapterMutation(
    properties.planId,
    properties.understanding.eventId,
  );
  return (
    <SharedBriefUnderstandingDocument
      {...properties}
      chapterConfirmation={{
        isPending: chapterMutation.isPending,
        confirm: (chapterId, confirm) =>
          chapterMutation.mutateAsync({ chapterId, confirm }),
        onError: (error) =>
          feedback.error(error, "Could not save the chapter review."),
      }}
      renderContradictions={(contradictions) => (
        <UnderstandingActionCard
          dockedBriefNotice={!properties.publicReview}
          clarificationQuestionsContent={
            properties.publicReview
              ? properties.clarificationQuestionsContent
              : undefined
          }
          contradictions={contradictions}
          eventId={properties.understanding.eventId ?? undefined}
        />
      )}
    />
  );
}
