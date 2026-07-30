"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useSession } from "@/lib/session";
import {
  useConceptReview,
  useDecideConceptReviewMutation,
  useRequestConceptReviewMutation,
} from "../../hooks/use-concept-review";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "./approval-pipeline-step";
import { ConceptSummaryPreviewFromJson } from "../lifecycle/concept-summary-preview";
import type { ConceptReviewStatus } from "../../types/approval";
import { useEventAuthorization } from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";

interface InternalReviewStepProps {
  readonly eventId: string;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
}

const STATUS_LABEL: Record<ConceptReviewStatus, string> = {
  PENDING: "Awaiting reviewer",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  WITHDRAWN: "Withdrawn",
  SUPERSEDED: "Superseded",
};

/**
 * A teammate signs off on the concept before it goes to the client — its
 * own pipeline step, extracted from what used to be a sub-block buried
 * inside the client-approval card with no visible step of its own.
 */
export function InternalReviewStep({
  eventId,
  stepNumber,
  state,
}: InternalReviewStepProps) {
  const { data: session } = useSession();
  const user = session?.user;
  const reviewQuery = useConceptReview(eventId);
  const authorization = useEventAuthorization(eventId);
  const canManageReview = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
        }
      : null,
    "EDIT_CONCEPT",
  );
  const review = reviewQuery.data ?? null;
  const requestReview = useRequestConceptReviewMutation(eventId);
  const decideReview = useDecideConceptReviewMutation(eventId);
  const teamMembersQuery = useEventTeamMembers(eventId);
  const teamMembers = (teamMembersQuery.data ?? []).filter(
    (member) => member.userId && member.userId !== user?.id,
  );
  const [selectedReviewerId, setSelectedReviewerId] = useState<string | null>(
    null,
  );
  const [changesComment, setChangesComment] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isAssignedReviewer =
    review?.status === "PENDING" &&
    review.current &&
    review.reviewerId === user?.id;
  const canRequestReviewer =
    canManageReview &&
    (!review ||
      !review.current ||
      review.status === "WITHDRAWN" ||
      review.status === "SUPERSEDED" ||
      review.status === "CHANGES_REQUESTED");

  const statusLabel = review
    ? review.current
      ? STATUS_LABEL[review.status]
      : "Concept changed — review again"
    : "Not started";

  return (
    <ApprovalPipelineStep
      state={state}
      statusLabel={statusLabel}
      stepNumber={stepNumber}
      subtitle="A teammate signs off before this goes to the client."
      title="Internal review"
    >
      {review?.snapshotJson ? (
        <>
          <MainButton
            className="mb-3"
            onClick={() => setPreviewOpen(true)}
            size="sm"
            type="button"
            variant="ghost"
          >
            View frozen review package
          </MainButton>
          <AppDialog
            className="sm:max-w-4xl"
            onOpenChange={setPreviewOpen}
            open={previewOpen}
            title="Internal review package"
          >
            <ConceptSummaryPreviewFromJson json={review.snapshotJson} />
          </AppDialog>
        </>
      ) : null}

      {review && !review.current ? (
        <p className="m-0 mb-3 rounded-md border border-warning bg-warn-tint px-3 py-2 text-xs text-warn">
          The Concept changed after this package was created. This review can no
          longer approve the current version; request a fresh review.
        </p>
      ) : null}

      {review?.comment && review.status === "CHANGES_REQUESTED" ? (
        <p className="m-0 mb-3 rounded-md border border-rule bg-paper px-3 py-2 text-xs text-ink-4">
          {review.comment}
        </p>
      ) : null}

      {isAssignedReviewer ? (
        <div className="space-y-2">
          <Textarea
            className="min-h-16 resize-none border-rule bg-paper text-xs text-ink placeholder:text-ink-5"
            onChange={(event) => setChangesComment(event.target.value)}
            placeholder="Required if requesting changes…"
            value={changesComment}
          />
          <div className="flex gap-2">
            <MainButton
              disabled={decideReview.isPending}
              onClick={() => {
                setFeedback(null);
                if (!review) return;
                decideReview.mutate({
                  reviewId: review.id,
                  payload: { decision: "APPROVED" },
                }, {
                  onSuccess: () => setFeedback({ type: "success", message: "Internal review approved. The Concept can now move to client approval." }),
                  onError: (error) => setFeedback({ type: "error", message: getApiErrorMessage(error, "Unable to approve the internal review.") }),
                });
              }}
              size="sm"
              type="button"
              variant="primary"
            >
              Approve concept
            </MainButton>
            <MainButton
              disabled={decideReview.isPending || !changesComment.trim()}
              onClick={() => {
                setFeedback(null);
                if (!review) return;
                decideReview.mutate({
                  reviewId: review.id,
                  payload: {
                    decision: "CHANGES_REQUESTED",
                    comment: changesComment.trim(),
                  },
                }, {
                  onSuccess: () => {
                    setChangesComment("");
                    setFeedback({ type: "success", message: "Changes requested. Update the Concept, then request a fresh review." });
                  },
                  onError: (error) => setFeedback({ type: "error", message: getApiErrorMessage(error, "Unable to request changes.") }),
                });
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              Request changes
            </MainButton>
          </div>
        </div>
      ) : canRequestReviewer ? (
        <div className="flex flex-wrap items-center gap-2">
          {teamMembers.length > 0 ? (
            <Select
              onValueChange={setSelectedReviewerId}
              value={selectedReviewerId ?? undefined}
            >
              <SelectTrigger className="h-8 w-48 border-rule bg-paper text-xs">
                <SelectValue placeholder="Select a reviewer" />
              </SelectTrigger>
              <SelectContent>
                {teamMembers.map((member) => (
                  <SelectItem key={member.userId} value={member.userId!}>
                    {member.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="m-0 text-xs text-ink-5">
              Add another team member to the event before requesting a review.
            </p>
          )}
          <MainButton
            disabled={!selectedReviewerId || requestReview.isPending}
            onClick={() => {
              setFeedback(null);
              if (!selectedReviewerId) return;
              requestReview.mutate({ reviewerId: selectedReviewerId }, {
                onSuccess: () => setFeedback({ type: "success", message: "Internal review requested. The assigned reviewer has been notified." }),
                onError: (error) => setFeedback({ type: "error", message: getApiErrorMessage(error, "Unable to request internal review.") }),
              });
            }}
            size="sm"
            type="button"
            variant="primary"
          >
            {requestReview.isPending
              ? "Requesting…"
              : "Send for internal review"}
          </MainButton>
        </div>
      ) : (
        <p className="m-0 text-xs text-ink-4">
          {canManageReview
            ? "Pending internal review."
            : "Internal review is managed by Concept governance."}
        </p>
      )}
      {feedback ? (
        <Alert className={`mt-3 ${feedback.type === "error" ? "border-danger bg-danger-tint/30 text-danger" : "border-success/30 bg-success-tint text-success"}`}>
          <AlertTitle>{feedback.type === "error" ? "Review action failed" : "Review updated"}</AlertTitle>
          <AlertDescription className={feedback.type === "error" ? "text-danger" : "text-success"}>
            {feedback.message}
          </AlertDescription>
        </Alert>
      ) : null}
    </ApprovalPipelineStep>
  );
}
