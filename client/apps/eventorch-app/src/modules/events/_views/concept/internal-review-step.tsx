"use client";

import { useState } from "react";
import { Button } from "@eventorch/ui/components/button";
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
          <Button
            className="mb-3"
            onClick={() => setPreviewOpen(true)}
            size="sm"
            type="button"
            variant="ghost"
          >
            View frozen review package
          </Button>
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
            <Button
              disabled={decideReview.isPending}
              onClick={() =>
                review &&
                decideReview.mutate({
                  reviewId: review.id,
                  payload: { decision: "APPROVED" },
                })
              }
              size="sm"
              type="button"
              variant="primary"
            >
              Approve concept
            </Button>
            <Button
              disabled={decideReview.isPending || !changesComment.trim()}
              onClick={() =>
                review &&
                decideReview.mutate({
                  reviewId: review.id,
                  payload: {
                    decision: "CHANGES_REQUESTED",
                    comment: changesComment.trim(),
                  },
                })
              }
              size="sm"
              type="button"
              variant="outline"
            >
              Request changes
            </Button>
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
          <Button
            disabled={!selectedReviewerId || requestReview.isPending}
            onClick={() =>
              selectedReviewerId &&
              requestReview.mutate({ reviewerId: selectedReviewerId })
            }
            size="sm"
            type="button"
            variant="primary"
          >
            {requestReview.isPending
              ? "Requesting…"
              : "Send for internal review"}
          </Button>
        </div>
      ) : (
        <p className="m-0 text-xs text-ink-4">
          {canManageReview
            ? "Pending internal review."
            : "Internal review is managed by Concept governance."}
        </p>
      )}
    </ApprovalPipelineStep>
  );
}
