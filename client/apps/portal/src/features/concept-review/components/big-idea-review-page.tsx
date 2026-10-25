"use client";

import type { EventBigIdea } from "@eventorch/api/contracts/corporate-planning";
import { BigIdeaBlueprintCard } from "@eventorch/event-documents/big-idea-document";
import { Icon } from "@eventorch/icons";
import type { BigIdeaReviewData } from "@eventorch/public-portals";
import {
  BigIdeaReviewNotFoundError,
  BigIdeaReviewService,
  HttpAdapter,
} from "@eventorch/public-portals";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { Field, FieldLabel } from "@eventorch/ui/primitives/field";
import { Textarea } from "@eventorch/ui/primitives/textarea";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const reviewService = new BigIdeaReviewService(new HttpAdapter());
type Screen =
  | "loading"
  | "error"
  | "not-found"
  | "expired"
  | "superseded"
  | "review"
  | "already-decided";
type Decision = "APPROVED" | "CHANGES_REQUESTED";

export default function BigIdeaReviewPage() {
  const { token, reviewToken } = useParams<{
    token: string;
    reviewToken: string;
  }>();
  const [screen, setScreen] = useState<Screen>("loading");
  const [data, setData] = useState<BigIdeaReviewData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [comment, setComment] = useState("");
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [responseRecorded, setResponseRecorded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "docx" | null>(
    null,
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [urlAction] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : new URLSearchParams(window.location.search).get("action"),
  );

  useEffect(() => {
    if (!reviewToken) return;
    let active = true;
    reviewService
      .getReview(reviewToken)
      .then((review) => {
        if (!active) return;
        setData(review);
        setLoadError(null);
        if (review.tokenStatus !== "PENDING") setScreen("already-decided");
        else if (review.expired) setScreen("expired");
        else if (review.superseded) setScreen("superseded");
        else {
          setScreen("review");
          if (urlAction === "approve") setDecision("APPROVED");
          else if (urlAction === "changes") setDecision("CHANGES_REQUESTED");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof BigIdeaReviewNotFoundError) setScreen("not-found");
        else {
          setLoadError(
            error instanceof Error
              ? error.message
              : "The review could not be loaded.",
          );
          setScreen("error");
        }
      });
    return () => {
      active = false;
    };
  }, [reviewToken, reloadKey, urlAction]);

  async function submitResponse(nextDecision: Decision) {
    if (!reviewToken || submitting) return;
    if (nextDecision === "CHANGES_REQUESTED" && !comment.trim()) {
      setDecisionError(
        "Describe what needs to change before sending your request.",
      );
      return;
    }
    setSubmitting(true);
    setDecisionError(null);
    try {
      await reviewService.submitDecision(
        reviewToken,
        nextDecision,
        nextDecision === "CHANGES_REQUESTED" ? comment.trim() : "",
      );
      setData((current) =>
        current
          ? {
              ...current,
              tokenStatus: nextDecision,
              clientComment:
                nextDecision === "CHANGES_REQUESTED" ? comment.trim() : "",
            }
          : current,
      );
      setScreen("already-decided");
      setResponseRecorded(true);
      setDecision(null);
    } catch (error: unknown) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "Your response was not recorded. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function downloadReview(format: "pdf" | "docx") {
    if (!reviewToken) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      const blob = await reviewService.downloadReview(reviewToken, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `big-idea-blueprint.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(
        `The ${format.toUpperCase()} could not be downloaded. Try again.`,
      );
    } finally {
      setExportingFormat(null);
    }
  }

  const showBlueprint =
    data &&
    ["review", "already-decided", "expired", "superseded"].includes(screen);
  return (
    <PageContainer as="main">
      {screen === "loading" ? (
        <div
          className="flex items-center gap-2 py-10 text-sm text-foreground-muted"
          role="status"
        >
          <Icon name="Refresh" size={16} className="animate-spin" /> Loading the
          Big Idea…
        </div>
      ) : null}
      {screen === "error" || screen === "not-found" ? (
        <div className="rounded-lg bg-surface-subtle p-6">
          <Icon name="Danger" size={18} className="text-warning" />
          <h1 className="m-0 mt-3 text-lg font-semibold text-foreground">
            {screen === "not-found"
              ? "Review link not found"
              : "Could not load the review"}
          </h1>
          <p className="m-0 mt-2 text-sm text-foreground-muted">
            {screen === "not-found"
              ? "Ask the planning team for a current link."
              : (loadError ?? "Check your connection and try again.")}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {screen === "error" ? (
              <ActionButton
                type="button"
                variant="primary"
                onClick={() => {
                  setScreen("loading");
                  setReloadKey((value) => value + 1);
                }}
              >
                Retry
              </ActionButton>
            ) : null}
            <ActionButton
              type="button"
              variant="outline"
              href={`/client/${token}`}
            >
              Back to client portal
            </ActionButton>
          </div>
        </div>
      ) : null}

      {showBlueprint ? (
        <>
          <header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
            <div className="min-w-0 max-w-3xl">
              <p className="m-0 text-sm text-foreground-muted">Big Idea</p>
              <h1 className="m-0 mt-1 text-2xl font-semibold tracking-tight text-foreground">
                {data.eventName}
              </h1>
              <p className="m-0 mt-3 max-w-2xl text-sm leading-relaxed text-foreground-muted">
                Review the direction below, then approve it or tell the planning
                team what needs to change.
              </p>
            </div>
            {screen === "already-decided" ? (
              <InlineNotice
                className="lg:w-80 lg:shrink-0"
                icon={
                  <Icon
                    name={
                      data.tokenStatus === "APPROVED" ? "TickCircle" : "Danger"
                    }
                    size={16}
                  />
                }
                title={
                  data.tokenStatus === "APPROVED"
                    ? "Approval recorded"
                    : "Change request recorded"
                }
                tone={data.tokenStatus === "APPROVED" ? "success" : "warning"}
              >
                <p className="m-0 text-xs text-foreground-muted">
                  {responseRecorded
                    ? "Your response has been sent to the planning team."
                    : "Your response was already sent to the planning team."}
                </p>
                {data.clientComment ? (
                  <p className="m-0 mt-2 text-xs text-foreground">
                    {data.clientComment}
                  </p>
                ) : null}
              </InlineNotice>
            ) : null}
            {screen === "expired" ? (
              <InlineNotice
                className="lg:w-80 lg:shrink-0"
                icon={<Icon name="Clock" size={16} />}
                title="Review link expired"
                tone="warning"
              >
                Ask the planning team for a new request. You can still read the
                direction below.
              </InlineNotice>
            ) : null}
            {screen === "superseded" ? (
              <InlineNotice
                className="lg:w-80 lg:shrink-0"
                icon={<Icon name="Refresh" size={16} />}
                title="A newer direction is available"
                tone="warning"
              >
                This request no longer accepts responses. Open the latest task
                in your client portal.
              </InlineNotice>
            ) : null}
          </header>
          <BigIdeaBlueprintCard
            bigIdea={data.bigIdea as unknown as EventBigIdea}
            isExporting={exportingFormat !== null}
            onExport={screen === "expired" ? undefined : downloadReview}
          />
          {exportError ? (
            <p className="m-0 mt-3 text-sm text-danger" role="alert">
              {exportError}
            </p>
          ) : null}
          {screen === "review" ? (
            <section
              className="mt-10 rounded-lg bg-surface-subtle p-5 sm:p-6"
              aria-labelledby="big-idea-response"
            >
              <h2
                className="m-0 text-base font-semibold text-foreground"
                id="big-idea-response"
              >
                Your response
              </h2>
              <p className="m-0 mt-1 text-sm text-foreground-muted">
                Choose after reviewing the direction. The planning team will
                receive your response.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <ActionButton
                  type="button"
                  variant="primary"
                  onClick={() => setDecision("APPROVED")}
                >
                  <Icon name="TickCircle" size={15} /> Approve the Big Idea
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="ghost"
                  onClick={() => setDecision("CHANGES_REQUESTED")}
                >
                  <Icon name="Edit" size={15} /> Request changes
                </ActionButton>
              </div>
            </section>
          ) : null}
          {screen === "superseded" || screen === "already-decided" ? (
            <div className="mt-6">
              <ActionButton
                type="button"
                variant="link"
                href={`/client/${token}`}
              >
                <Icon name="ArrowLeft2" size={14} /> Back to client portal
              </ActionButton>
            </div>
          ) : null}
        </>
      ) : null}

      <AppDialog
        open={decision !== null}
        onOpenChange={(open) => {
          if (!open && !submitting) {
            setDecision(null);
            setDecisionError(null);
          }
        }}
        title={
          decision === "APPROVED" ? "Approve the Big Idea?" : "Request changes"
        }
        description={
          decision === "APPROVED"
            ? "Your approval will be sent to the planning team."
            : "Tell the planning team what should change before you approve the direction."
        }
        footer={
          <div className="flex justify-end gap-2">
            <ActionButton
              type="button"
              variant="outline"
              isDisabled={submitting}
              onClick={() => {
                setDecision(null);
                setDecisionError(null);
              }}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              isDisabled={
                submitting ||
                (decision === "CHANGES_REQUESTED" && !comment.trim())
              }
              onClick={() => {
                if (decision) void submitResponse(decision);
              }}
            >
              {submitting
                ? "Sending…"
                : decision === "APPROVED"
                  ? "Send approval"
                  : "Send change request"}
            </ActionButton>
          </div>
        }
      >
        {decision === "CHANGES_REQUESTED" ? (
          <Field>
            <FieldLabel
              className="mb-2 block text-sm font-medium text-foreground"
              htmlFor="big-idea-change-comment"
            >
              What needs to change?
            </FieldLabel>
            <Textarea
              id="big-idea-change-comment"
              className="min-h-28"
              value={comment}
              onChange={(event) => {
                setComment(event.target.value);
                setDecisionError(null);
              }}
              placeholder="Describe the change the planning team should make."
              aria-invalid={Boolean(decisionError)}
            />
          </Field>
        ) : (
          <p className="m-0 text-sm text-foreground-muted">
            Confirm that this direction reflects what you want for the event.
          </p>
        )}
        {decisionError ? (
          <p className="m-0 mt-3 text-sm text-danger" role="alert">
            {decisionError}
          </p>
        ) : null}
      </AppDialog>
    </PageContainer>
  );
}
