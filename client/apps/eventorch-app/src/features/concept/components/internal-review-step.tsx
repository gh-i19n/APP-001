"use client";

import {
  ApprovalPipelineStep,
  type ApprovalStepState,
} from "@/features/concept/components/approval-pipeline-step";
import {
  useConceptReview,
  useDecideConceptReviewMutation,
  useRequestConceptReviewMutation,
} from "@/features/concept/hooks/use-concept-review";
import { ConceptSummaryPreviewFromJson } from "@/features/event-workspace/components/concept-summary-preview";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { feedback } from "@/infrastructure/services/feedback";
import { useSession } from "@/infrastructure/session/index";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { cn } from "@eventorch/ui/lib/utils";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/primitives/select";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useState } from "react";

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
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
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
  const isWaitingForTeammate =
    !review &&
    packageReady &&
    canManageReview &&
    reviewQuery.isSuccess &&
    teamMembersQuery.isSuccess &&
    teamMembers.length === 0;
  const statusLabel = !review
    ? !packageReady
      ? "Complete package first"
      : !canManageReview
        ? "Ask a planner to assign"
        : teamMembers.length === 0
          ? "Add a teammate"
          : "Choose a reviewer"
    : !review.current && !conceptLocked
      ? "Review the updated package"
      : review.status === "APPROVED"
        ? "Approved"
        : review.status === "CHANGES_REQUESTED"
          ? "Changes needed"
          : review.status === "PENDING"
            ? isAssignedReviewer
              ? "Your review"
              : reviewer?.name
                ? `Awaiting ${reviewer.name}`
                : "Awaiting reviewer"
            : review.status === "WITHDRAWN"
              ? "Review withdrawn"
              : review.status === "SUPERSEDED"
                ? "Package changed"
                : "Review needs attention";

  /** Sends a new frozen package to the teammate chosen by the planner. */
  function requestSelectedReview() {
    if (!selectedReviewerId) return;
    requestReview.mutate(
      { reviewerId: selectedReviewerId },
      {
        onSuccess: () => {
          setSelectedReviewerId(undefined);
          feedback.success(
            "Team review requested",
            "The assigned reviewer has been notified.",
          );
        },
        onError: (error) =>
          feedback.error(error, "Unable to request team review."),
      },
    );
  }

  /** Records the assigned reviewer's approval of the frozen package. */
  function approveReview() {
    if (!review) return;
    decideReview.mutate(
      { reviewId: review.id, payload: { decision: "APPROVED" } },
      {
        onSuccess: (result) => {
          if (result.status === "APPROVED" && result.current) {
            feedback.success(
              "Team review approved",
              "The Concept can now move to client approval.",
            );
            return;
          }
          feedback.error(
            new Error("The Concept changed before the review was recorded."),
            "This review no longer applies. Request a new review of the updated Concept.",
          );
        },
        onError: (error) =>
          feedback.error(error, "Unable to approve the team review."),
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
        emptyState={isWaitingForTeammate}
        id="internal-review"
        state={isWaitingForTeammate ? "todo" : state}
        statusLabel={statusLabel}
        stepNumber={stepNumber}
        subtitle="A teammate reviews this package before it goes to the client."
        title="Team review"
      >
        {reviewQuery.isLoading || teamMembersQuery.isLoading ? (
          <div className={cn("space-y-3")}>
            <Skeleton className={cn("h-14 w-full rounded-lg")} />
            <Skeleton className={cn("h-9 w-64 rounded-md")} />
          </div>
        ) : reviewQuery.isError || teamMembersQuery.isError ? (
          <InlineNotice
            icon={<Icon name="Warning2" size={15} />}
            title="Team review could not be loaded"
            tone="danger"
          >
            Refresh this page before assigning or deciding this checkpoint.
          </InlineNotice>
        ) : (
          <div className={cn("space-y-5")}>
            {review && !review.current && !conceptLocked ? (
              <InlineNotice
                icon={<Icon name="Refresh" size={15} />}
                title="The Concept changed after this review was created"
                tone="warning"
              >
                The earlier review no longer applies to this version. Assign a
                new review below.
              </InlineNotice>
            ) : review?.status === "APPROVED" ? (
              <InlineNotice
                icon={<Icon name="TickCircle" size={15} />}
                title="Team review complete"
                tone="success"
              >
                {conceptLocked
                  ? "This approval is kept with the version the client approved."
                  : reviewer?.name
                    ? `${reviewer.name} approved the current version.`
                    : "The current package passed team review."}
              </InlineNotice>
            ) : review?.status === "CHANGES_REQUESTED" ? (
              <InlineNotice
                icon={<Icon name="Warning2" size={15} />}
                title="The reviewer requested changes"
                tone="warning"
              >
                {review.comment ||
                  "Update the Concept package, then assign a fresh review."}
              </InlineNotice>
            ) : review?.status === "PENDING" && review.current ? (
              <InlineNotice
                icon={<Icon name="Info" size={15} />}
                title={
                  isAssignedReviewer
                    ? "Your decision is needed"
                    : "What happens next"
                }
                tone="info"
              >
                {isAssignedReviewer
                  ? "Approve this version so a planner can send it to the client. If it needs changes, explain what the planner should update."
                  : `${reviewer?.name ?? "The assigned teammate"} can approve this version or request changes. A planner can send it to the client after approval.`}
              </InlineNotice>
            ) : null}

            {!packageReady && !review ? (
              <InlineNotice
                icon={<Icon name="Shield" size={15} />}
                title="Finish the approval package first"
                tone="info"
              >
                Complete the remaining Concept decisions using the summary
                beside this workflow. Team review starts when they are done.
              </InlineNotice>
            ) : null}

            {review?.snapshotJson && review.status !== "APPROVED" ? (
              <ActionButton
                onClick={() => setPreviewOpen(true)}
                size="sm"
                type="button"
                variant="outline"
              >
                View version under review
              </ActionButton>
            ) : null}

            {isAssignedReviewer ? (
              <div className={cn("space-y-3 rounded-xl bg-surface-subtle p-4")}>
                <Field>
                  <FieldLabel
                    className={cn("text-xs font-medium text-foreground-muted")}
                    htmlFor="internal-review-comment"
                  >
                    Feedback when requesting changes
                  </FieldLabel>
                  <Textarea
                    className={cn("mt-1.5 min-h-24 resize-none bg-surface")}
                    id="internal-review-comment"
                    onChange={(event) => setChangesComment(event.target.value)}
                    placeholder="Explain what needs to change and why."
                    value={changesComment}
                  />
                </Field>
                <div className={cn("flex flex-wrap gap-2")}>
                  <ActionButton
                    isDisabled={decideReview.isPending}
                    onClick={approveReview}
                    size="sm"
                    type="button"
                  >
                    Approve Concept package
                  </ActionButton>
                  <ActionButton
                    isDisabled={
                      decideReview.isPending || !changesComment.trim()
                    }
                    onClick={requestChanges}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Request changes
                  </ActionButton>
                </div>
              </div>
            ) : canRequestReviewer ? (
              teamMembers.length > 0 ? (
                <div
                  className={cn("flex flex-col gap-3 sm:flex-row sm:items-end")}
                >
                  <Field className={cn("w-full max-w-sm")}>
                    <FieldLabel htmlFor="internal-review-reviewer-trigger">
                      Assign a reviewer
                    </FieldLabel>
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
                  </Field>
                  <ActionButton
                    isDisabled={!selectedReviewerId || requestReview.isPending}
                    isLoading={requestReview.isPending}
                    onClick={requestSelectedReview}
                    type="button"
                  >
                    Request team review
                  </ActionButton>
                </div>
              ) : (
                <EmptyState
                  align="center"
                  className="border-0 p-0 text-foreground-muted md:p-0"
                  icon={<Icon name="People" size={20} />}
                  title="Add a teammate to review"
                  description="A different event team member must review this package before it goes to the client. Add them to this event to continue."
                  actions={
                    <ActionButton
                      type="button"
                      href={`/events/${eventId}/people`}
                    >
                      Manage event team
                    </ActionButton>
                  }
                />
              )
            ) : !canManageReview ? (
              <p className={cn("m-0 text-sm text-foreground-muted")}>
                Team review is managed by an event planner with Concept editing
                access.
              </p>
            ) : null}
          </div>
        )}
      </ApprovalPipelineStep>

      {review?.snapshotJson ? (
        <AppDialog
          className={cn("sm:max-w-5xl")}
          description="This is the exact Concept version sent to the teammate for review."
          onOpenChange={setPreviewOpen}
          open={previewOpen}
          title="Concept version under review"
        >
          <ConceptSummaryPreviewFromJson json={review.snapshotJson} />
        </AppDialog>
      ) : null}
    </>
  );
}
