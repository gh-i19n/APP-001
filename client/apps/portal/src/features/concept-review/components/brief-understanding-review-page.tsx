"use client";

import type {
  BriefUnderstanding,
  CorporateEventNormalization,
  PlanningIssue,
} from "@eventorch/api/contracts/corporate-planning";
import { BriefUnderstandingDocument } from "@eventorch/event-documents/brief-understanding-document";
import { ClientClarificationSurvey } from "@eventorch/event-documents/components/client-clarification-survey";
import {
  coerceResolutionValue,
  parseResolutionSchema,
  validateResolutionValue,
  type ResolutionFieldSchema,
} from "@eventorch/event-documents/utilities/resolution-schema";
import { Icon } from "@eventorch/icons";
import {
  BriefUnderstandingReviewService,
  HttpAdapter,
} from "@eventorch/public-portals";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { ConfirmDialog } from "@eventorch/ui/components/confirm-dialog";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@eventorch/ui/primitives/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/primitives/dialog";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const reviewService = new BriefUnderstandingReviewService(new HttpAdapter());

type ReviewData = {
  eventName: string;
  understanding: CorporateEventNormalization;
  tokenStatus: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientComment: string;
  expired: boolean;
  clarificationQuestions: PlanningIssue[];
};

type Screen = "loading" | "error" | "expired" | "review";

async function fetchReview(token: string): Promise<ReviewData> {
  const data = await reviewService.getReview(token);
  return data as unknown as ReviewData;
}

async function submitDecision(
  token: string,
  decision: "APPROVED" | "CHANGES_REQUESTED",
  comment: string,
  answers: Record<string, Record<string, unknown>>,
) {
  await reviewService.submitDecision(token, decision, comment, answers);
}

// Public (magic-link) client portal page for reviewing the planner's
// understanding of the client's brief. It shows the understanding document plus
// any unresolved clarification questions, and lets the client either
// confirm the understanding is correct or request changes with a comment.
export default function BriefUnderstandingReviewPage() {
  const { reviewToken } = useParams<{ token: string; reviewToken: string }>();
  const [screen, setScreen] = useState<Screen>("loading");
  const [data, setData] = useState<ReviewData | null>(null);
  const [decision, setDecision] = useState<
    "APPROVED" | "CHANGES_REQUESTED" | null
  >(null);
  const [completedDecision, setCompletedDecision] = useState<
    "APPROVED" | "CHANGES_REQUESTED" | null
  >(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function closeDecisionDialog() {
    if (submitting) return;
    setDecision(null);
    setError(null);
  }

  useEffect(() => {
    if (!reviewToken) return;
    fetchReview(reviewToken)
      .then((review) => {
        setData(review);
        setScreen(review.expired ? "expired" : "review");
      })
      .catch(() => setScreen("error"));
  }, [reviewToken]);

  async function handleSubmit() {
    if (!reviewToken || !decision || submitting) return;
    if (decision === "CHANGES_REQUESTED" && !comment.trim()) {
      setError("Please explain what needs to be corrected.");
      return;
    }
    const unresolvedQuestions =
      data?.clarificationQuestions.filter((question) =>
        ["OPEN", "REOPENED", "ESCALATED"].includes(question.status),
      ) ?? [];
    const answerPayload: Record<string, Record<string, unknown>> = {};
    for (const question of unresolvedQuestions) {
      const field = questionField(question);
      const rawValue = answers[question.id] ?? "";
      const validationError = validateResolutionValue(rawValue, field);
      if (decision === "APPROVED" && validationError) {
        setError(
          `${question.question}: ${validationError} Close this dialog to answer it in the brief.`,
        );
        return;
      }
      if (!rawValue.trim()) continue;
      answerPayload[question.id] = {
        [field.key]: coerceResolutionValue(rawValue, field.valueType),
      };
    }

    setSubmitting(true);
    setError(null);
    try {
      const submittedComment = comment.trim();
      await submitDecision(
        reviewToken,
        decision,
        submittedComment,
        answerPayload,
      );
      try {
        setData(await fetchReview(reviewToken));
      } catch {
        setData((current) =>
          current
            ? {
                ...current,
                tokenStatus: decision,
                clientComment: submittedComment,
              }
            : current,
        );
      }
      setCompletedDecision(decision);
      setDecision(null);
      setFeedbackOpen(true);
    } catch (submissionError) {
      let latestReview: ReviewData | null = null;
      try {
        latestReview = await fetchReview(reviewToken);
      } catch {
        // The review status is unavailable, so avoid claiming the submission failed.
      }
      if (latestReview) {
        setData(latestReview);
        if (latestReview.tokenStatus === decision) {
          setCompletedDecision(decision);
          setDecision(null);
          setFeedbackOpen(true);
          return;
        }
        if (latestReview.expired) {
          setDecision(null);
          setScreen("expired");
          return;
        }
        if (latestReview.tokenStatus !== "PENDING") {
          setDecision(null);
          setScreen("review");
          return;
        }
      }
      setError(
        latestReview
          ? submissionError instanceof Error
            ? submissionError.message
            : "We couldn't send your response. Please try again."
          : "We couldn't confirm whether your response was received. Reopen this review link to check its status before sending again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const understanding: BriefUnderstanding | null = data
    ? {
        id: "",
        planId: "",
        eventId: "",
        sourceDocumentId: null,
        confirmedChapters: [],
        status:
          data.tokenStatus === "APPROVED"
            ? "CONFIRMED"
            : data.tokenStatus === "CHANGES_REQUESTED"
              ? "CHANGES_REQUESTED"
              : "UNDER_REVIEW",
        latestVersionNumber: data.tokenStatus === "APPROVED" ? 1 : 0,
        latestConfirmedVersionId: null,
        confirmedAt: null,
        content: data.understanding,
      }
    : null;

  return (
    <PageContainer as="main">
      {screen === "loading" ? (
        <div className="flex justify-center py-24">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-foreground border-t-transparent" />
        </div>
      ) : null}
      {screen === "error" || screen === "expired" ? (
        <MessageCard
          icon={screen === "expired" ? "Clock" : "AlertTriangle"}
          message={
            screen === "expired"
              ? "Ask your event planner to send a new review request."
              : "This review link is invalid or has been removed."
          }
          title={screen === "expired" ? "Link expired" : "Link not found"}
        />
      ) : null}
      {screen === "review" && understanding && data ? (
        <>
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="min-w-0 max-w-3xl">
              <p className="m-0 text-sm font-medium text-foreground-muted">
                Event brief
              </p>
              <h1 className="m-0 mt-1 text-2xl font-semibold tracking-tight text-foreground">
                {data.eventName}
              </h1>
              <p className="m-0 mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted">
                {data.tokenStatus === "PENDING"
                  ? "Review the details below. Confirm them if they match your request, or tell the planning team what to change."
                  : "You can continue reviewing the brief below."}
              </p>
            </div>
            {data.tokenStatus !== "PENDING" ? (
              <InlineNotice
                className="lg:w-80 lg:shrink-0"
                icon={<Icon name="Check" size={16} />}
                title={
                  data.tokenStatus === "APPROVED"
                    ? "Your confirmation is recorded"
                    : "Your change request is recorded"
                }
                tone="success"
              >
                <InlineNoticeDescription>
                  The planning team has been notified.
                </InlineNoticeDescription>
                {data.clientComment ? (
                  <p className="m-0 mt-3 rounded-lg bg-surface p-3 text-sm text-foreground-muted">
                    {data.clientComment}
                  </p>
                ) : null}
              </InlineNotice>
            ) : null}
          </div>
          <BriefUnderstandingDocument
            clarificationQuestionsContent={
              data.tokenStatus === "PENDING" &&
              data.clarificationQuestions.length > 0 ? (
                <ClientClarificationSurvey
                  answers={answers}
                  onAnswerChange={(issueId, value) =>
                    setAnswers((current) => ({
                      ...current,
                      [issueId]: value,
                    }))
                  }
                  questions={data.clarificationQuestions}
                />
              ) : undefined
            }
            publicReview
            showOutline={false}
            understanding={understanding}
          />
          {data.tokenStatus === "PENDING" ? (
            <section
              aria-labelledby="brief-response-heading"
              className="mt-10 w-full"
            >
              <h2
                className="m-0 text-lg font-semibold text-foreground"
                id="brief-response-heading"
              >
                Your response
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                Choose how to respond after reviewing the brief. The planning
                team will receive your response.
              </p>

              <div
                aria-label="Choose your response"
                className="mt-5 grid gap-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
                role="group"
              >
                <ActionButton
                  aria-haspopup="dialog"
                  className="h-auto min-h-24 w-full items-start justify-start whitespace-normal rounded-lg border-0 bg-success-subtle p-4 text-left hover:bg-success/15 sm:p-5"
                  isDisabled={submitting}
                  onClick={() => {
                    setDecision("APPROVED");
                    setError(null);
                  }}
                  type="button"
                  variant="ghost"
                >
                  <Icon
                    className="mt-0.5 shrink-0 text-success"
                    name="TickCircle"
                    size={18}
                  />
                  <span className="block min-w-0 flex-1">
                    <span className="block text-base font-semibold text-success">
                      Confirm the brief
                    </span>
                    <span className="mt-1 block text-sm font-normal leading-relaxed text-foreground-muted">
                      The details match your request.
                    </span>
                  </span>
                </ActionButton>
                <ActionButton
                  aria-haspopup="dialog"
                  className="h-auto min-h-24 w-full items-start justify-start whitespace-normal rounded-lg border-0 bg-transparent p-4 text-left hover:bg-warning-subtle sm:p-5"
                  isDisabled={submitting}
                  onClick={() => {
                    setDecision("CHANGES_REQUESTED");
                    setError(null);
                  }}
                  type="button"
                  variant="ghost"
                >
                  <Icon
                    className="mt-0.5 shrink-0 text-warning"
                    name="Edit"
                    size={16}
                  />
                  <span className="block min-w-0 flex-1">
                    <span className="block font-medium text-foreground">
                      Request changes
                    </span>
                    <span className="mt-1 block text-sm font-normal leading-relaxed text-foreground-muted">
                      Tell the planning team what needs correcting.
                    </span>
                  </span>
                </ActionButton>
              </div>

              <ConfirmDialog
                confirmLabel="Send confirmation"
                description="Confirm that the brief reflects your request. Answer any open clarification questions before sending. The planning team will receive your confirmation."
                isPending={submitting}
                onConfirm={handleSubmit}
                onOpenChange={(open) => {
                  if (!open) closeDecisionDialog();
                }}
                open={decision === "APPROVED"}
                pendingLabel="Sending confirmation…"
                title="Confirm the brief?"
              >
                {error ? (
                  <p className="m-0 text-sm text-danger" role="alert">
                    {error}
                  </p>
                ) : null}
              </ConfirmDialog>

              <Dialog
                onOpenChange={(open) => {
                  if (!open) closeDecisionDialog();
                }}
                open={decision === "CHANGES_REQUESTED"}
              >
                <DialogContent hideClose>
                  <DialogHeader>
                    <DialogTitle>Request changes</DialogTitle>
                    <DialogDescription>
                      Tell the planning team what needs correcting before they
                      continue with the brief.
                    </DialogDescription>
                  </DialogHeader>
                  <Field>
                    <FieldLabel
                      className="block text-sm font-medium text-foreground"
                      htmlFor="brief-change-request"
                    >
                      What needs to change? (required)
                    </FieldLabel>
                    <Textarea
                      aria-describedby={
                        error && !comment.trim()
                          ? "brief-response-error"
                          : undefined
                      }
                      aria-invalid={Boolean(error) && !comment.trim()}
                      className="min-h-32 resize-y bg-surface"
                      disabled={submitting}
                      id="brief-change-request"
                      onChange={(event) => {
                        setComment(event.target.value);
                        setError(null);
                      }}
                      placeholder="Describe the changes you need"
                      value={comment}
                    />
                  </Field>
                  {error ? (
                    <p
                      className="m-0 text-sm text-danger"
                      id="brief-response-error"
                      role="alert"
                    >
                      {error}
                    </p>
                  ) : null}
                  <DialogFooter>
                    <ActionButton
                      isDisabled={submitting}
                      onClick={closeDecisionDialog}
                      type="button"
                      variant="outline"
                    >
                      Cancel
                    </ActionButton>
                    <ActionButton
                      isDisabled={submitting}
                      isLoading={submitting}
                      onClick={handleSubmit}
                      type="button"
                      variant="primary"
                    >
                      {submitting ? "Sending request…" : "Send change request"}
                    </ActionButton>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </section>
          ) : null}
        </>
      ) : null}
      <AlertDialog onOpenChange={setFeedbackOpen} open={feedbackOpen}>
        <AlertDialogContent>
          <span className="flex size-10 items-center justify-center rounded-full bg-success-subtle">
            <Icon className="text-success" name="TickCircle" size={22} />
          </span>
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>
              {completedDecision === "APPROVED"
                ? "Your confirmation is recorded"
                : "Your change request is recorded"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {completedDecision === "APPROVED"
                ? "Your confirmation has been sent to the planning team."
                : "Your requested changes have been sent to the planning team."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Done</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
}

function questionField(question: PlanningIssue): ResolutionFieldSchema {
  return (
    parseResolutionSchema(question.answerSchemaJson)?.field ?? {
      key: "value",
      label: question.question,
      valueType: "STRING",
      control: "TEXTAREA",
      required: true,
      placeholder: "Enter your answer",
      options: [],
      constraints: {},
    }
  );
}

function MessageCard({
  icon,
  message,
  title,
}: {
  readonly icon: Parameters<typeof Icon>[0]["name"];
  readonly message: string;
  readonly title: string;
}) {
  return (
    <div className="max-w-4xl rounded-xl border border-border bg-surface p-8 text-center sm:p-10">
      <Icon className="mx-auto text-warning" name={icon} size={22} />
      <h1 className="mt-4 text-base font-semibold text-foreground">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-foreground-muted">
        {message}
      </p>
    </div>
  );
}
