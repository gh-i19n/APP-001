"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { httpClient } from "@/lib/http/http-adapter";
import { BriefUnderstandingDocument } from "@/modules/events/_views/dashboards/brief-understanding-document";
import type {
  BriefUnderstanding,
  CorporateEventNormalization,
  PlanningIssue,
} from "@/modules/events/types/corporate-planning";
import type { ApiResponse } from "@/modules/events/types/orchestration";
import {
  coerceResolutionValue,
  parseResolutionSchema,
  validateResolutionValue,
  type ResolutionFieldSchema,
} from "@/modules/events/_views/planning/resolution-schema";
import { ClientClarificationSurvey } from "@/modules/events/_views/planning/client-clarification-survey";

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
  const response = await httpClient.get<ApiResponse<ReviewData>>(
    `/api/v1/public/brief-understanding-review/${token}`,
  );
  if (
    !response ||
    response.status >= 400 ||
    response.data.status !== "success" ||
    !response.data.data
  ) {
    throw new Error("Review not found");
  }
  return response.data.data;
}

async function submitDecision(
  token: string,
  decision: "APPROVED" | "CHANGES_REQUESTED",
  comment: string,
  answers: Record<string, Record<string, unknown>>,
) {
  const response = await httpClient.post<ApiResponse<void>>(
    `/api/v1/public/brief-understanding-review/${token}/decision`,
    { decision, comment, answers },
  );
  if (!response || response.status >= 400) {
    throw new Error(response?.data.message ?? "Failed to submit decision");
  }
}

export default function BriefUnderstandingReviewPage() {
  const { token } = useParams<{ token: string }>();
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
    if (!token) return;
    fetchReview(token)
      .then((review) => {
        setData(review);
        setScreen(review.expired ? "expired" : "review");
      })
      .catch(() => setScreen("error"));
  }, [token]);

  async function handleSubmit() {
    if (!token || !decision) return;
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
      await submitDecision(token, decision, comment.trim(), answerPayload);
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
    <div className="min-h-screen bg-paper">
      <div className="bg-ink px-6 py-4">
        <span className="text-xs font-bold uppercase tracking-widest text-ink-3">
          eventorch
        </span>
      </div>
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {screen === "loading" ? (
          <div className="flex justify-center py-24">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent" />
          </div>
        ) : null}
        {screen === "error" || screen === "expired" ? (
          <MessageCard
            icon={screen === "expired" ? "Clock" : "AlertTriangle"}
            title={screen === "expired" ? "Link expired" : "Link not found"}
            message={
              screen === "expired"
                ? "Ask your event planner to send a new review request."
                : "This review link is invalid or has been removed."
            }
          />
        ) : null}
        {screen === "review" && understanding && data ? (
          <>
            <BriefUnderstandingDocument
              clarificationQuestionsContent={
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
              }
              publicReview
              understanding={understanding}
            />
            <section className="mt-6 rounded-xl border border-rule bg-white p-6">
              {data.tokenStatus !== "PENDING" ? (
                <div className="flex items-start gap-3">
                  <Icon
                    className={
                      data.tokenStatus === "APPROVED"
                        ? "text-green-600"
                        : "text-amber-600"
                    }
                    name={
                      data.tokenStatus === "APPROVED"
                        ? "Check"
                        : "AlertTriangle"
                    }
                    size={18}
                  />
                  <div>
                    <h2 className="m-0 text-sm font-semibold text-ink">
                      {data.tokenStatus === "APPROVED"
                        ? "Understanding of the brief confirmed"
                        : "Changes already requested"}
                    </h2>
                    <p className="m-0 mt-1 text-sm text-ink-4">
                      Your response has been recorded. You can still review the
                      full document above.
                    </p>
                    {data.clientComment ? (
                      <p className="m-0 mt-3 rounded-lg bg-paper p-3 text-sm text-ink-3">
                        {data.clientComment}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="m-0 text-sm font-semibold text-ink">
                    Your response
                  </h2>
                  <p className="mt-1 text-sm text-ink-4">
                    Confirm that this document reflects the brief, or request
                    corrections before creative development begins.
                  </p>
                  {decision === "CHANGES_REQUESTED" ? (
                    <textarea
                      className="mt-3 h-28 w-full resize-none rounded-xl border border-rule bg-eo-card px-4 py-3 text-sm text-ink focus:border-ink focus:outline-none"
                      onChange={(event) => setComment(event.target.value)}
                      placeholder="Describe what is missing, incorrect, or misunderstood."
                      value={comment}
                    />
                  ) : null}
                  {error ? (
                    <p className="mt-3 text-xs text-red-600">{error}</p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      onClick={() => setDecision("APPROVED")}
                      type="button"
                      variant="primary"
                    >
                      <Icon name="Check" size={13} />
                      Confirm understanding of the brief
                    </Button>
                    <Button
                      onClick={() => setDecision("CHANGES_REQUESTED")}
                      type="button"
                      variant="outline"
                    >
                      <Icon name="AlertTriangle" size={13} />
                      Request changes
                    </Button>
                    {decision ? (
                      <Button
                        disabled={
                          submitting ||
                          (decision === "CHANGES_REQUESTED" && !comment.trim())
                        }
                        onClick={handleSubmit}
                        type="button"
                      >
                        {submitting ? "Submitting..." : "Submit response"}
                      </Button>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          </>
        ) : null}
        {screen === "done" ? (
          <MessageCard
            icon={decision === "APPROVED" ? "Check" : "AlertTriangle"}
            title={
              decision === "APPROVED"
                ? "Understanding of the brief confirmed"
                : "Feedback submitted"
            }
            message="The planning team has been notified of your response."
          />
        ) : null}
        <p className="mt-8 text-center text-xs text-ink-5">
          Powered by <strong>eventorch</strong>
        </p>
      </main>
    </div>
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
    <div className="rounded-2xl border border-rule bg-white p-10 text-center">
      <Icon className="mx-auto text-amber-500" name={icon} size={22} />
      <h1 className="mt-4 text-base font-semibold text-ink">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-4">{message}</p>
    </div>
  );
}
