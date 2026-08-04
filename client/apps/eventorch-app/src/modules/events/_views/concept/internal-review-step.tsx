"use client";

import { useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { useSession } from "@/lib/session";
import { feedback } from "@/lib/tools/feedback";
import {
  useConceptReview,
  useDecideConceptReviewMutation,
  useRequestConceptReviewMutation,
} from "../../hooks/use-concept-review";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "../../hooks/use-planner-event";
import { canEventAction } from "../../lib/event-authorization";
import { ConceptSummaryPreviewFromJson } from "../lifecycle/concept-summary-preview";
import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "./approval-pipeline-step";

interface InternalReviewStepProps {
  readonly eventId: string;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
  readonly packageReady: boolean;
  readonly conceptLocked: boolean;
}

/**
 * Runs the internal sign-off checkpoint against a frozen Concept snapshot.
 * Only the assigned reviewer can decide; any later Concept edit makes the
 * snapshot stale and requires a fresh request before client dispatch.
 */
export function InternalReviewStep({
  eventId,
  stepNumber,
  state,
  packageReady,
  conceptLocked,
}: InternalReviewStepProps) {
  const { data: session } = useSession();
  const user = session?.user;
  const reviewQuery = useConceptReview(eventId);
  const authorization = useEventAuthorization(eventId);
  const teamMembersQuery = useEventTeamMembers(eventId);
  const requestReview = useRequestConceptReviewMutation(eventId);
  const decideReview = useDecideConceptReviewMutation(eventId);
  const [selectedReviewerId, setSelectedReviewerId] = useState<string>();
  const [changesComment, setChangesComment] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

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
  const teamMembers = (teamMembersQuery.data ?? []).filter(
    (member) => member.userId && member.userId !== user?.id,
  );
  const reviewer = (teamMembersQuery.data ?? []).find(
    (member) => member.userId === review?.reviewerId,
  );
  const isAssignedReviewer =
    !conceptLocked &&
    review?.status === "PENDING" &&
    review.current &&
    review.reviewerId === user?.id;
  const canRequestReviewer =
    !conceptLocked &&
    canManageReview &&
    packageReady &&
    (!review ||
      !review.current ||
      ["WITHDRAWN", "SUPERSEDED", "CHANGES_REQUESTED"].includes(review.status));
  const statusLabel = !review
    ? "Not requested"
    : !review.current && !conceptLocked
      ? "Package changed"
      : review.status === "APPROVED"
        ? "Approved"
        : review.status === "CHANGES_REQUESTED"
          ? "Changes requested"
          : review.status === "PENDING"
            ? "Awaiting reviewer"
            : "Not active";

  /** Sends a new frozen package to the teammate chosen by the planner. */
  function requestSelectedReview() {
    if (!selectedReviewerId) return;
    requestReview.mutate(
      { reviewerId: selectedReviewerId },
      {
        onSuccess: () => {
          setSelectedReviewerId(undefined);
          feedback.success(
            "Internal review requested",
            "The assigned reviewer has been notified.",
          );
        },
        onError: (error) =>
          feedback.error(error, "Unable to request internal review."),
      },
    );
  }

  /** Records the assigned reviewer's approval of the frozen package. */
  function approveReview() {
    if (!review) return;
    decideReview.mutate(
      { reviewId: review.id, payload: { decision: "APPROVED" } },
      {
        onSuccess: () =>
          feedback.success(
            "Internal review approved",
            "The Concept can now move to client approval.",
          ),
        onError: (error) =>
          feedback.error(error, "Unable to approve the internal review."),
      },
    );
  }

  /** Returns the package to the planner with actionable reviewer feedback. */
  function requestChanges() {
    if (!review || !changesComment.trim()) return;
    decideReview.mutate(
      {
        reviewId: review.id,
        payload: {
          decision: "CHANGES_REQUESTED",
          comment: changesComment.trim(),
        },
      },
      {
        onSuccess: () => {
          setChangesComment("");
          feedback.success(
            "Changes requested",
            "Update the Concept, then request a fresh review.",
          );
        },
        onError: (error) => feedback.error(error, "Unable to request changes."),
      },
    );
  }

  return (
    <>
      <ApprovalPipelineStep
        id="internal-review"
        state={state}
        statusLabel={statusLabel}
        stepNumber={stepNumber}
        subtitle="A second planner checks the frozen package before it leaves the team."
        title="Internal sign-off"
      >
        {reviewQuery.isLoading || teamMembersQuery.isLoading ? (
          <div className={cn("space-y-3")}>
            <Skeleton className={cn("h-14 w-full rounded-lg")} />
            <Skeleton className={cn("h-9 w-64 rounded-md")} />
          </div>
        ) : reviewQuery.isError || teamMembersQuery.isError ? (
          <InlineNotice
            icon={<Icon name="AlertCircle" size={15} />}
            title="Internal review could not be loaded"
            tone="risk"
          >
            Refresh this page before assigning or deciding this checkpoint.
          </InlineNotice>
        ) : (
          <div className={cn("space-y-5")}>
            {review && !review.current && !conceptLocked ? (
              <InlineNotice
                icon={<Icon name="RefreshCw" size={15} />}
                title="The Concept changed after this review was created"
                tone="warn"
              >
                The old decision remains in the audit trail, but it cannot
                approve the current package. Assign a fresh review below.
              </InlineNotice>
            ) : review?.status === "APPROVED" ? (
              <InlineNotice
                icon={<Icon name="CheckCircle2" size={15} />}
                title="Internal sign-off recorded"
                tone="ok"
              >
                {conceptLocked
                  ? "This sign-off is retained as audit evidence for the client-approved baseline."
                  : reviewer?.name
                    ? `${reviewer.name} approved the current frozen package.`
                    : "The current frozen package passed internal review."}
              </InlineNotice>
            ) : review?.status === "CHANGES_REQUESTED" ? (
              <InlineNotice
                icon={<Icon name="AlertTriangle" size={15} />}
                title="The reviewer requested changes"
                tone="risk"
              >
                {review.comment ||
                  "Update the Concept package, then assign a fresh review."}
              </InlineNotice>
            ) : review?.status === "PENDING" && review.current ? (
              <InlineNotice
                icon={<Icon name="Clock" size={15} />}
                title={
                  isAssignedReviewer
                    ? "This decision is assigned to you"
                    : `Waiting for ${reviewer?.name ?? "the assigned reviewer"}`
                }
                tone="info"
              >
                Review the frozen package. Approval unlocks the client request;
                requested changes return it to the planner.
              </InlineNotice>
            ) : null}

            {!packageReady && !review ? (
              <InlineNotice
                icon={<Icon name="Shield" size={15} />}
                title="Finish the approval package first"
                tone="neutral"
              >
                Use the readiness summary beside this workflow to complete the
                remaining Concept decisions. Internal review opens when the
                package is complete.
              </InlineNotice>
            ) : null}

            {review?.snapshotJson ? (
              <MainButton
                onClick={() => setPreviewOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                View frozen package
              </MainButton>
            ) : null}

            {isAssignedReviewer ? (
              <div className={cn("space-y-3 rounded-xl bg-surface-subtle p-4")}>
                <div>
                  <label
                    className={cn("text-xs font-medium text-foreground-muted")}
                    htmlFor="internal-review-comment"
                  >
                    Feedback when requesting changes
                  </label>
                  <Textarea
                    className={cn("mt-1.5 min-h-24 resize-none bg-surface")}
                    id="internal-review-comment"
                    onChange={(event) => setChangesComment(event.target.value)}
                    placeholder="Explain what needs to change and why."
                    value={changesComment}
                  />
                </div>
                <div className={cn("flex flex-wrap gap-2")}>
                  <MainButton
                    isDisabled={decideReview.isPending}
                    onClick={approveReview}
                    size="sm"
                    type="button"
                  >
                    Approve Concept package
                  </MainButton>
                  <MainButton
                    isDisabled={
                      decideReview.isPending || !changesComment.trim()
                    }
                    onClick={requestChanges}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Request changes
                  </MainButton>
                </div>
              </div>
            ) : canRequestReviewer ? (
              teamMembers.length > 0 ? (
                <div
                  className={cn("flex flex-col gap-3 sm:flex-row sm:items-end")}
                >
                  <div className={cn("w-full max-w-sm space-y-1.5")}>
                    <p
                      className={cn(
                        "m-0 text-xs font-medium text-foreground-muted",
                      )}
                    >
                      Assign a reviewer
                    </p>
                    <Select
                      onValueChange={setSelectedReviewerId}
                      value={selectedReviewerId}
                    >
                      <SelectTrigger
                        className={cn("w-full bg-surface")}
                        id="internal-review-reviewer-trigger"
                      >
                        <SelectValue placeholder="Choose a teammate" />
                      </SelectTrigger>
                      <SelectContent>
                        {teamMembers.map((member) => (
                          <SelectItem
                            key={member.userId}
                            value={member.userId!}
                          >
                            {member.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <MainButton
                    isDisabled={!selectedReviewerId || requestReview.isPending}
                    isLoading={requestReview.isPending}
                    onClick={requestSelectedReview}
                    type="button"
                  >
                    Send for internal review
                  </MainButton>
                </div>
              ) : (
                <Empty className={cn("border-0 p-0 text-left md:p-0")}>
                  <EmptyHeader className={cn("items-start text-left")}>
                    <EmptyMedia variant="icon">
                      <Icon name="Users" size={20} />
                    </EmptyMedia>
                    <EmptyTitle>Add a second planner first</EmptyTitle>
                    <EmptyDescription className={cn("text-left")}>
                      Internal sign-off must come from another event team
                      member. Add them without losing this checkpoint.
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent className={cn("items-start")}>
                    <MainButton href={`/events/${eventId}/people`}>
                      Open event people
                    </MainButton>
                  </EmptyContent>
                </Empty>
              )
            ) : !canManageReview ? (
              <p className={cn("m-0 text-sm text-foreground-muted")}>
                Internal review is managed by Concept governance.
              </p>
            ) : null}
          </div>
        )}
      </ApprovalPipelineStep>

      {review?.snapshotJson ? (
        <AppDialog
          className={cn("sm:max-w-5xl")}
          description="Read the exact Concept snapshot assigned to the internal reviewer."
          onOpenChange={setPreviewOpen}
          open={previewOpen}
          title="Review frozen Concept package"
        >
          <ConceptSummaryPreviewFromJson json={review.snapshotJson} />
        </AppDialog>
      ) : null}
    </>
  );
}
