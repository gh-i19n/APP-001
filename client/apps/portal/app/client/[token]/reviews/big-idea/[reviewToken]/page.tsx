"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button";
import { BigIdeaBlueprintCard } from "@eventorch/event-app/modules/events/_views/planning/big-idea-section";
import { BigIdeaReviewService, HttpAdapter } from "@eventorch/public-portals";
import type { BigIdeaReviewData } from "@eventorch/public-portals";
import type { EventBigIdea } from "@eventorch/event-app/modules/events/types/corporate-planning";

const reviewService = new BigIdeaReviewService(new HttpAdapter());

type ReviewData = BigIdeaReviewData;

async function fetchReview(token: string): Promise<ReviewData> {
  return reviewService.getReview(token);
}

async function submitDecision(
  token: string,
  decision: string,
  comment: string,
) {
  await reviewService.submitDecision(token, decision, comment);
}

async function downloadReview(
  token: string,
  format: "pdf" | "docx",
): Promise<void> {
  try {
    const blob = await reviewService.downloadReview(token, format);
    const filename = `big-idea-blueprint.${format}`;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch {
    throw new Error(`Failed to download ${format.toUpperCase()}`);
  }
}

type Screen =
  | "loading"
  | "error"
  | "already-decided"
  | "expired"
  | "review"
  | "done";

// Public (magic-link) client portal page for reviewing a Big Idea blueprint.
// No app shell here — this is a standalone screen a client opens from an
// emailed review link, without ever signing into the main app. Walks the
// client through viewing the blueprint, then approving it or requesting
// changes, tracked entirely by local screen state rather than routing.
export default function BigIdeaReviewPage() {
  const { reviewToken } = useParams<{ token: string; reviewToken: string }>();
  const [screen, setScreen] = useState<Screen>("loading");
  const [data, setData] = useState<ReviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "docx" | null>(
    null,
  );
  const [exportError, setExportError] = useState<string | null>(null);
  const [decision, setDecision] = useState<
    "APPROVED" | "CHANGES_REQUESTED" | null
  >(null);
  const [urlAction] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("action");
  });

  useEffect(() => {
    if (!reviewToken) return;
    fetchReview(reviewToken)
      .then((d) => {
        setData(d);
        if (d.expired) {
          setScreen("expired");
          return;
        }
        if (d.tokenStatus !== "PENDING") {
          setScreen("already-decided");
          return;
        }
        if (urlAction === "approve") setDecision("APPROVED");
        if (urlAction === "changes") setDecision("CHANGES_REQUESTED");
        setScreen("review");
      })
      .catch(() => setScreen("error"));
  }, [reviewToken, urlAction]);

  async function handleApprove() {
    if (!reviewToken) return;
    setSubmitting(true);
    try {
      await submitDecision(reviewToken, "APPROVED", "");
      setDecision("APPROVED");
      setScreen("done");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestChanges() {
    if (!reviewToken) return;
    if (!comment.trim()) {
      setError("Please describe the changes you need.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitDecision(reviewToken, "CHANGES_REQUESTED", comment.trim());
      setDecision("CHANGES_REQUESTED");
      setScreen("done");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExport(format: "pdf" | "docx") {
    if (!reviewToken) return;
    setExportingFormat(format);
    setExportError(null);
    try {
      await downloadReview(reviewToken, format);
    } catch (exportFailure: unknown) {
      setExportError(
        exportFailure instanceof Error
          ? exportFailure.message
          : "The blueprint could not be downloaded.",
      );
    } finally {
      setExportingFormat(null);
    }
  }

  return (
    <div className="min-h-screen bg-surface">
      <div className="mx-auto max-w-225 px-4 py-10 sm:px-5 sm:py-12">
        {screen === "loading" ? (
          <div className="flex items-center justify-center py-24">
            <span className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-foreground border-t-transparent" />
          </div>
        ) : null}

        {screen === "error" ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-danger-subtle">
              <Icon className="text-danger" name="AlertTriangle" size={20} />
            </div>
            <h1 className="mb-2 text-base font-semibold text-foreground">
              Link not found
            </h1>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-foreground-muted">
              This review link is invalid or has been removed. Please ask your
              event planner to resend it.
            </p>
          </div>
        ) : null}

        {screen === "expired" ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-warning-subtle">
              <Icon className="text-warning" name="Clock" size={20} />
            </div>
            <h1 className="mb-2 text-base font-semibold text-foreground">
              Link expired
            </h1>
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-foreground-muted">
              This review link has expired. Please ask your event planner to
              send a new review link.
            </p>
          </div>
        ) : null}

        {(screen === "review" || screen === "already-decided") && data ? (
          <>
            <BigIdeaBlueprintCard
              bigIdea={data.bigIdea as unknown as EventBigIdea}
              isExporting={exportingFormat !== null}
              onExport={handleExport}
            />
            {exportError ? (
              <p className="m-0 pt-3 text-xs text-danger">{exportError}</p>
            ) : null}

            {screen === "already-decided" ? (
              <div className="pt-4">
                <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                  <div className="flex items-start gap-3">
                    <Icon
                      className={
                        data.tokenStatus === "APPROVED"
                          ? "text-success"
                          : "text-warning"
                      }
                      name={
                        data.tokenStatus === "APPROVED"
                          ? "Check"
                          : "AlertTriangle"
                      }
                      size={18}
                    />
                    <div>
                      <h2 className="m-0 text-sm font-semibold text-foreground">
                        {data.tokenStatus === "APPROVED"
                          ? "Blueprint approved"
                          : "Changes requested"}
                      </h2>
                      <p className="m-0 mt-1 text-sm leading-relaxed text-foreground-muted">
                        Your response has already been recorded. The full
                        blueprint remains available above for reference.
                      </p>
                      {data.clientComment ? (
                        <div className="mt-4 rounded-xl border border-border bg-surface p-4">
                          <div className="mb-2 text-xs font-semibold text-foreground-muted">
                            Your feedback
                          </div>
                          <p className="m-0 text-sm leading-relaxed text-foreground-muted">
                            {data.clientComment}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-4">
                <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                  <h2 className="mb-1 text-sm font-semibold text-foreground">
                    Your response
                  </h2>
                  <p className="mb-5 text-sm leading-relaxed text-foreground-muted">
                    Review the blueprint above, then approve it to advance the
                    plan or request changes if adjustments are needed.
                  </p>
                  {decision === "APPROVED" ? (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-success bg-success-subtle p-4">
                      <Icon
                        className="mt-0.5 shrink-0 text-success"
                        name="Check"
                        size={15}
                      />
                      <p className="text-sm leading-relaxed text-success">
                        You&apos;re about to <strong>approve</strong> this
                        blueprint. Click confirm to finalise.
                      </p>
                    </div>
                  ) : decision === "CHANGES_REQUESTED" ? (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-warning bg-warning-subtle p-4">
                      <Icon
                        className="mt-0.5 shrink-0 text-warning"
                        name="AlertTriangle"
                        size={15}
                      />
                      <p className="text-sm leading-relaxed text-warning">
                        You&apos;re requesting changes. Please describe what
                        needs to be revised below.
                      </p>
                    </div>
                  ) : null}

                  {decision === "CHANGES_REQUESTED" ? (
                    <textarea
                      className="mb-4 h-28 w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted focus:border-foreground focus:outline-none"
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Describe the changes you need — e.g. the theme doesn't align with our brand tone, or the audience definition is too broad…"
                      value={comment}
                    />
                  ) : null}

                  {error ? (
                    <p className="mb-3 text-xs text-danger">{error}</p>
                  ) : null}

                  <div className="flex items-center gap-3">
                    {decision !== "APPROVED" ? (
                      <MainButton
                        className="gap-2"
                        onClick={() => {
                          setDecision("APPROVED");
                          setError(null);
                        }}
                        type="button"
                        variant="primary"
                      >
                        <Icon name="Check" size={13} />
                        Approve Blueprint
                      </MainButton>
                    ) : (
                      <MainButton
                        className="gap-2"
                        isDisabled={submitting}
                        isLoading={submitting}
                        onClick={handleApprove}
                        type="button"
                        variant="primary"
                      >
                        {submitting ? "Confirming…" : (
                          <>
                            <Icon name="Check" size={13} />
                            Confirm Approval
                          </>
                        )}
                      </MainButton>
                    )}

                    {decision !== "CHANGES_REQUESTED" ? (
                      <MainButton
                        className="gap-2 rounded-lg border border-border px-4 py-2 text-xs font-medium text-foreground-muted transition-colors hover:bg-surface"
                        onClick={() => {
                          setDecision("CHANGES_REQUESTED");
                          setError(null);
                        }}
                        type="button"
                        variant="ghost"
                      >
                        <Icon name="AlertTriangle" size={13} />
                        Request Changes
                      </MainButton>
                    ) : (
                      <MainButton
                        className="gap-2"
                        isDisabled={submitting || !comment.trim()}
                        isLoading={submitting}
                        onClick={handleRequestChanges}
                        type="button"
                        variant="primary"
                      >
                        {submitting ? "Submitting…" : (
                          <>
                            <Icon name="AlertTriangle" size={13} />
                            Submit Feedback
                          </>
                        )}
                      </MainButton>
                    )}

                    {decision !== null ? (
                      <MainButton
                        className="text-xs text-foreground-muted transition-colors hover:text-foreground-muted"
                        onClick={() => {
                          setDecision(null);
                          setComment("");
                          setError(null);
                        }}
                        type="button"
                        variant="ghost"
                      >
                        Cancel
                      </MainButton>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}

        {screen === "done" ? (
          <div className="rounded-2xl border border-border bg-surface p-10 text-center">
            <div
              className={cn("mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full", decision === "APPROVED" ? "bg-success-subtle" : "bg-warning-subtle")}
            >
              <Icon
                className={
                  decision === "APPROVED" ? "text-success" : "text-warning"
                }
                name={decision === "APPROVED" ? "Check" : "AlertTriangle"}
                size={22}
              />
            </div>
            <h1 className="mb-2 text-xl font-semibold text-foreground">
              {decision === "APPROVED"
                ? "Blueprint approved"
                : "Feedback submitted"}
            </h1>
            <p className="mx-auto max-w-md text-sm leading-relaxed text-foreground-muted">
              The planning team has been notified of your response.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
