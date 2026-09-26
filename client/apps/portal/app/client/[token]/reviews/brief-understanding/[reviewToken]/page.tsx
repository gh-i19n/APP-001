"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  InlineNotice,
  InlineNoticeDescription,
} from "@eventorch/ui/components/inline-notice";
import {
  BriefUnderstandingReviewService,
  HttpAdapter,
} from "@eventorch/public-portals";
import { BriefUnderstandingDocument } from "@eventorch/event-app/modules/events/_views/dashboards/brief-understanding-document";
import type {
  BriefUnderstanding,
  CorporateEventNormalization,
  PlanningIssue,
} from "@eventorch/event-app/modules/events/types/corporate-planning";
import {
  coerceResolutionValue,
  parseResolutionSchema,
  validateResolutionValue,
  type ResolutionFieldSchema,
} from "@eventorch/event-app/modules/events/_views/planning/resolution-schema";
import { ClientClarificationSurvey } from "@eventorch/event-app/modules/events/_views/planning/client-clarification-survey";

const reviewService = new BriefUnderstandingReviewService(new HttpAdapter());

type ReviewData = {
  eventName: string;
  understanding: CorporateEventNormalization;
  tokenStatus: "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
  clientComment: string;
  expired: boolean;
  clarificationQuestions: PlanningIssue[];
};

type Screen = "loading" | "error" | "expired" | "review" | "done";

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
  const [comment, setComment] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    if (!reviewToken || !decision) return;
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
        setError(`${question.question}: ${validationError}`);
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
      await submitDecision(
        reviewToken,
        decision,
        comment.trim(),
        answerPayload,
      );
      setScreen("done");
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Something went wrong.",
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
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-10">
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
          <div className="mb-8 max-w-3xl">
            <p className="m-0 text-sm font-medium text-foreground-muted">
              Event brief
            </p>
            <h1 className="m-0 mt-1 text-2xl font-semibold tracking-tight text-foreground">
              {data.eventName}
            </h1>
            <p className="m-0 mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted">
              Review the details below. Confirm them if they match your request,
              or tell the planning team what to change.
            </p>
          </div>
          <BriefUnderstandingDocument
            clarificationQuestionsContent={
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
          {data.tokenStatus !== "PENDING" ? (
            <InlineNotice
              className="mt-8"
              icon={
                <Icon
                  name={
                    data.tokenStatus === "APPROVED" ? "Check" : "AlertTriangle"
                  }
                  size={16}
                />
              }
              title={
                data.tokenStatus === "APPROVED"
                  ? "Understanding of the brief confirmed"
                  : "Changes already requested"
              }
              tone={data.tokenStatus === "APPROVED" ? "ok" : "warn"}
            >
              <InlineNoticeDescription>
                Your response has been recorded. You can still review the
                full document above.
              </InlineNoticeDescription>
              {data.clientComment ? (
                <p className="m-0 mt-3 rounded-lg bg-surface p-3 text-sm text-foreground-muted">
                  {data.clientComment}
                </p>
              ) : null}
            </InlineNotice>
          ) : (
            <section className="mt-8 max-w-4xl rounded-xl border border-border bg-surface p-5 sm:p-6">
                <h2 className="m-0 text-base font-semibold text-foreground">
                  Your response
                </h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  Confirm that this brief reflects your request, or request
                  changes before the planning team continues.
                </p>
                {decision === "CHANGES_REQUESTED" ? (
                  <textarea
                    className="mt-3 h-28 w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground focus:border-foreground focus:outline-none"
                    onChange={(event) => setComment(event.target.value)}
                    placeholder="Describe what is missing, incorrect, or misunderstood."
                    value={comment}
                  />
                ) : null}
                {error ? (
                  <p className="mt-3 text-xs text-danger">{error}</p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-3">
                  <MainButton
                    onClick={() => setDecision("APPROVED")}
                    type="button"
                    variant="primary"
                  >
                    <Icon name="Check" size={13} />
                    Confirm understanding of the brief
                  </MainButton>
                  <MainButton
                    onClick={() => setDecision("CHANGES_REQUESTED")}
                    type="button"
                    variant="outline"
                  >
                    <Icon name="AlertTriangle" size={13} />
                    Request changes
                  </MainButton>
                  {decision ? (
                    <MainButton
                      isDisabled={
                        submitting ||
                        (decision === "CHANGES_REQUESTED" && !comment.trim())
                      }
                      isLoading={submitting}
                      onClick={handleSubmit}
                      type="button"
                    >
                      {submitting ? "Submitting..." : "Submit response"}
                    </MainButton>
                  ) : null}
                </div>
            </section>
          )}
        </>
      ) : null}
      {screen === "done" ? (
        <MessageCard
          icon={decision === "APPROVED" ? "Check" : "AlertTriangle"}
          message="The planning team has been notified of your response."
          title={
            decision === "APPROVED"
              ? "Understanding of the brief confirmed"
              : "Feedback submitted"
          }
        />
      ) : null}
    </main>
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
