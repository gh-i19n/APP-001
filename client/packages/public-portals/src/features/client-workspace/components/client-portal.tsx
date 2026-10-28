"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  FormControl,
  FormControlLabel,
  TextAreaInput,
} from "@eventorch/ui/components/form-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import Link from "next/link";
import { useState } from "react";
import {
  useClientPortal,
  useSubmitClientDecision,
} from "../hooks/use-client-portal";
import type {
  ClientPortalApprovalStatus,
  ClientPortalDecisionPayload,
} from "../types/client-portal";
import { ConceptApprovalSummary } from "./concept-approval-summary";

type Decision = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

const STATUS_LABEL: Partial<Record<ClientPortalApprovalStatus, string>> = {
  SENT: "Awaiting response",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  EXPIRED: "Expired",
};

const DECISION_CONFIG: Record<
  Decision,
  {
    readonly label: string;
    readonly variant: "primary" | "outline" | "destructive";
    readonly placeholder: string;
  }
> = {
  APPROVED: {
    label: "Approve",
    variant: "primary",
    placeholder: "Optional approval note…",
  },
  CHANGES_REQUESTED: {
    label: "Request changes",
    variant: "outline",
    placeholder: "Describe the changes you need…",
  },
  REJECTED: {
    label: "Reject",
    variant: "destructive",
    placeholder: "Explain why this request is rejected…",
  },
};

function formatDate(value: string | null): string | null {
  return formatViewerDate(value, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getConceptPreview(json: string | null): string | null {
  if (!json) return null;
  try {
    const snapshot: unknown = JSON.parse(json);
    if (!snapshot || typeof snapshot !== "object") return null;
    const record = snapshot as Record<string, unknown>;
    return typeof record.bigIdeaTheme === "string" && record.bigIdeaTheme.trim()
      ? record.bigIdeaTheme
      : typeof record.eventName === "string" && record.eventName.trim()
        ? record.eventName
        : null;
  } catch {
    return null;
  }
}

function SnapshotSection({ json }: { readonly json: string }) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") {
    return null;
  }
  const entries = Object.entries(parsed as Record<string, unknown>)
    .filter(
      ([, value]) => typeof value === "string" || typeof value === "number",
    )
    .slice(0, 8);
  if (entries.length === 0) {
    return null;
  }

  return (
    <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
      {entries.map(([key, value]) => (
        <div key={key}>
          <dt className="text-xs text-foreground-muted">
            {key.replace(/_/g, " ")}
          </dt>
          <dd className="m-0 mt-1 text-sm text-foreground">{String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

type ClientPortalViewMode = "overview" | "reviews" | "approvals" | "approval";

export function ClientPortal({
  token,
  view = "overview",
  approvalId,
}: {
  readonly token: string;
  readonly view?: ClientPortalViewMode;
  readonly approvalId?: string;
}) {
  const { data: portal, isLoading, isError, refetch } = useClientPortal(token);
  const submitDecision = useSubmitClientDecision(token);
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | null>(
    null,
  );
  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(
    null,
  );
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  function beginDecision(approvalId: string, decision: Decision) {
    setSelectedApprovalId(approvalId);
    setSelectedDecision(decision);
    setComment("");
    setFormError(null);
    submitDecision.reset();
  }

  function submit(approvalId: string) {
    if (!selectedDecision || selectedApprovalId !== approvalId) {
      return;
    }
    if (
      (selectedDecision === "CHANGES_REQUESTED" ||
        selectedDecision === "REJECTED") &&
      !comment.trim()
    ) {
      setFormError("Explain your response before submitting.");
      return;
    }
    setFormError(null);
    const payload: ClientPortalDecisionPayload = {
      decision: selectedDecision,
      comment: comment.trim() || null,
    };
    submitDecision.mutate(
      { approvalId, payload },
      {
        onSuccess: () => {
          setSelectedApprovalId(null);
          setSelectedDecision(null);
          setComment("");
        },
      },
    );
  }

  const nextReview = portal?.reviews.find(
    (review) => review.status === "PENDING" && !review.expired,
  );
  const nextApproval = portal?.approvals.find(
    (approval) => approval.status === "SENT" && !approval.expired,
  );
  const approvalToView =
    portal?.approvals.find((approval) => approval.id === approvalId) ??
    (view === "approvals" && portal?.approvals.length === 1
      ? portal.approvals[0]
      : undefined);

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
      {isLoading ? (
        <div
          aria-label="Loading client workspace"
          aria-busy="true"
          className="max-w-4xl space-y-4"
        >
          <LoadingSkeleton className="h-8 w-2/3" />
          <LoadingSkeleton className="h-4 w-1/3" />
          <LoadingSkeleton className="mt-8 h-24 w-full rounded-lg" />
          <LoadingSkeleton className="h-16 w-full rounded-md" />
          <LoadingSkeleton className="h-16 w-full rounded-md" />
        </div>
      ) : null}

      {isError && !isLoading ? (
        <div className="max-w-xl py-4">
          <Icon
            className="mb-3 text-foreground-muted"
            name="AlertCircle"
            size={20}
          />
          <h1 className="font-sans text-lg font-semibold text-foreground">
            We couldn&apos;t load this workspace
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Check your connection and try again. If this link is no longer
            valid, ask your planner for a new one.
          </p>
          <ActionButton
            className="mt-5"
            onClick={() => void refetch()}
            size="sm"
            type="button"
          >
            Try again
          </ActionButton>
        </div>
      ) : null}

      {!isLoading && !isError && portal ? (
        <div className="space-y-10">
          {view === "overview" ? (
            <section className="max-w-4xl" id="overview">
              <h1 className="m-0 max-w-3xl font-sans text-2xl font-semibold tracking-tight text-foreground">
                {portal.eventName}
              </h1>
              <div className="mt-8 flex items-start gap-4 rounded-lg border border-border bg-surface p-5 sm:p-6">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-foreground">
                  <Icon
                    name={nextReview || nextApproval ? "Clock" : "CheckCircle2"}
                    size={20}
                  />
                </span>
                <div className="min-w-0">
                  <h2 className="m-0 text-lg font-semibold text-foreground">
                    {nextReview || nextApproval
                      ? "Your response is needed"
                      : "Your responses are on record"}
                  </h2>
                  <p className="m-0 mt-1 max-w-2xl text-sm text-foreground-muted">
                    {nextReview
                      ? `Start with ${nextReview.title}. The planning team is waiting for your review.`
                      : nextApproval
                        ? `Review ${nextApproval.title} and record your decision.`
                        : "You can revisit the documents you reviewed and the decisions you made for this event."}
                  </p>
                  {nextReview || nextApproval ? (
                    <ActionButton
                      type="button"
                      className="mt-4"
                      href={
                        nextReview
                          ? nextReview.reviewType === "BIG_IDEA"
                            ? `/client/${token}/reviews/big-idea/${nextReview.reviewToken}`
                            : `/client/${token}/reviews/brief-understanding/${nextReview.reviewToken}`
                          : `/client/${token}/approvals/${nextApproval?.id}`
                      }
                      size="sm"
                    >
                      {nextReview ? "Open review" : "Review request"}
                    </ActionButton>
                  ) : null}
                </div>
              </div>

              <div className="mt-9">
                <h2 className="m-0 text-lg font-semibold text-foreground">
                  Event record
                </h2>
                <p className="m-0 mt-1 text-sm text-foreground-muted">
                  The documents and decisions shared with you.
                </p>
                {portal.reviews.length + portal.approvals.length === 0 ? (
                  <p className="mt-5 text-sm text-foreground-muted">
                    Nothing has been shared yet. Your planner will send a link
                    when your input is needed.
                  </p>
                ) : (
                  <ul className="m-0 mt-5 space-y-2 p-0">
                    {portal.reviews.map((review) => (
                      <li key={review.reviewToken}>
                        <Link
                          className="group flex min-h-20 items-center gap-4 rounded-md bg-surface-subtle px-4 py-3 text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          href={
                            review.reviewType === "BIG_IDEA"
                              ? `/client/${token}/reviews/big-idea/${review.reviewToken}`
                              : `/client/${token}/reviews/brief-understanding/${review.reviewToken}`
                          }
                        >
                          <Icon
                            className="text-foreground-muted"
                            name="DocumentText"
                            size={20}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">
                              {review.title}
                            </span>
                            <span className="block text-xs text-foreground-muted">
                              {review.status === "PENDING" && !review.expired
                                ? "Waiting for your review"
                                : review.status === "APPROVED"
                                  ? "Confirmed by you"
                                  : review.expired
                                    ? "Review link expired"
                                    : "Changes requested by you"}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-sm font-medium">
                            {review.reviewType === "BIG_IDEA"
                              ? "Read blueprint"
                              : "Read brief"}
                            <Icon name="ArrowRight" size={16} />
                          </span>
                        </Link>
                      </li>
                    ))}
                    {portal.approvals.map((approval) => (
                      <li key={approval.id}>
                        <Link
                          className="group flex min-h-20 items-center gap-4 rounded-md bg-surface-subtle px-4 py-3 text-foreground transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          href={`/client/${token}/approvals/${approval.id}`}
                        >
                          <Icon
                            className="text-foreground-muted"
                            name="ClipboardText"
                            size={20}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">
                              {approval.subjectType === "EVENT_PLAN"
                                ? (getConceptPreview(approval.snapshotJson) ??
                                  "Event concept")
                                : approval.title}
                            </span>
                            <span className="block text-xs text-foreground-muted">
                              {approval.status === "SENT" && !approval.expired
                                ? "Decision needed"
                                : approval.expired
                                  ? "Request expired"
                                  : `${STATUS_LABEL[approval.status] ?? "Response recorded"}${approval.decidedAt ? ` · ${formatDate(approval.decidedAt)}` : ""}`}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-2 text-sm font-medium">
                            {approval.subjectType === "EVENT_PLAN"
                              ? "Read concept"
                              : "View decision"}
                            <Icon name="ArrowRight" size={16} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ) : null}

          {view === "reviews" ? (
            <section className="max-w-5xl" id="reviews">
              <h1 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
                Planning reviews
              </h1>

              {portal.reviews.length === 0 ? (
                <p className="mt-5 text-sm text-foreground-muted">
                  No reviews have been sent for this event.
                </p>
              ) : (
                <ul className="m-0 mt-7 grid gap-4 p-0 md:grid-cols-2">
                  {portal.reviews.map((review) => {
                    const route =
                      review.reviewType === "BIG_IDEA"
                        ? `/client/${token}/reviews/big-idea/${review.reviewToken}`
                        : `/client/${token}/reviews/brief-understanding/${review.reviewToken}`;
                    return (
                      <li key={review.reviewToken}>
                        <Link
                          className="group flex h-full min-h-64 flex-col rounded-lg border border-border bg-surface p-6 text-foreground transition-colors hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          href={route}
                        >
                          <div className="flex items-start justify-between">
                            <span className="flex size-10 items-center justify-center rounded-md bg-surface-subtle text-foreground-muted group-hover:bg-surface-hover">
                              <Icon
                                name={
                                  review.reviewType === "BIG_IDEA"
                                    ? "MagicStar"
                                    : "DocumentText"
                                }
                                size={20}
                              />
                            </span>
                            <Icon
                              className="text-foreground-muted transition-transform group-hover:translate-x-1"
                              name="ArrowRight"
                              size={18}
                            />
                          </div>
                          <div className="mt-8 flex-1">
                            <h2 className="m-0 text-lg font-semibold text-foreground">
                              {review.title}
                            </h2>
                            <p className="m-0 mt-2 max-w-sm text-sm text-foreground-muted">
                              {review.reviewType === "BIG_IDEA"
                                ? "The creative direction proposed for your event."
                                : "The planning team's interpretation of your event brief."}
                            </p>
                          </div>
                          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 text-sm">
                            <span className="inline-flex items-center gap-2 text-foreground-muted">
                              <Icon
                                className={
                                  review.status === "APPROVED"
                                    ? "text-success"
                                    : "text-foreground-muted"
                                }
                                name={
                                  review.status === "APPROVED"
                                    ? "CheckCircle2"
                                    : "Clock"
                                }
                                size={16}
                              />
                              {review.expired
                                ? "Link expired"
                                : review.status === "PENDING"
                                  ? "Waiting for your response"
                                  : review.status === "APPROVED"
                                    ? "Confirmed"
                                    : "Changes requested"}
                            </span>
                            <span className="font-medium text-foreground">
                              {review.status === "PENDING" && !review.expired
                                ? "Review document"
                                : "Open document"}
                            </span>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {view === "approvals" && portal.approvals.length !== 1 ? (
            <section className="max-w-5xl" id="approvals">
              <h1 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
                Approval requests
              </h1>
              {portal.approvals.length === 0 ? (
                <p className="mt-6 text-sm text-foreground-muted">
                  No approval requests have been sent.
                </p>
              ) : (
                <ul className="m-0 mt-7 space-y-4 p-0">
                  {portal.approvals.map((approval) => {
                    const pending =
                      approval.status === "SENT" && !approval.expired;
                    const preview = getConceptPreview(approval.snapshotJson);
                    return (
                      <li key={approval.id}>
                        <Link
                          className="group grid gap-6 rounded-lg border border-border bg-surface p-6 text-foreground transition-colors hover:border-border-strong hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
                          href={`/client/${token}/approvals/${approval.id}`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-sm text-foreground-muted">
                              <Icon name="ClipboardText" size={16} />
                              Event concept
                            </div>
                            <h2 className="m-0 mt-5 text-xl font-semibold tracking-tight text-foreground">
                              {preview ?? approval.title}
                            </h2>
                            {preview && preview !== approval.title ? (
                              <p className="m-0 mt-1 text-sm text-foreground-muted">
                                {approval.title}
                              </p>
                            ) : null}
                            <p className="m-0 mt-5 inline-flex items-center gap-2 text-sm">
                              <Icon
                                className={
                                  approval.status === "APPROVED"
                                    ? "text-success"
                                    : "text-foreground-muted"
                                }
                                name={
                                  approval.status === "APPROVED"
                                    ? "CheckCircle2"
                                    : "Clock"
                                }
                                size={16}
                              />
                              {pending
                                ? approval.dueDate
                                  ? `Decision needed by ${formatDate(approval.dueDate)}`
                                  : "Waiting for your decision"
                                : approval.expired
                                  ? "Request expired"
                                  : `${STATUS_LABEL[approval.status] ?? "Response recorded"}${approval.decidedAt ? ` on ${formatDate(approval.decidedAt)}` : ""}`}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-2 text-sm font-medium">
                            {pending ? "Review and decide" : "Read decision"}
                            <Icon
                              className="transition-transform group-hover:translate-x-1"
                              name="ArrowRight"
                              size={16}
                            />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {view === "approval" &&
          !portal.approvals.some((approval) => approval.id === approvalId) ? (
            <section className="max-w-xl rounded-lg border border-border bg-surface p-6">
              <h1 className="m-0 text-xl font-semibold text-foreground">
                Approval request unavailable
              </h1>
              <p className="m-0 mt-2 text-sm text-foreground-muted">
                This request is no longer available in your workspace.
              </p>
              <ActionButton
                type="button"
                className="mt-5"
                href={`/client/${token}/approvals`}
                variant="outline"
              >
                View approval requests
              </ActionButton>
            </section>
          ) : null}

          {(view === "approval" ||
            (view === "approvals" && portal.approvals.length === 1)) &&
          approvalToView ? (
            <section id="approval-detail">
              <h1 className="m-0 text-2xl font-semibold tracking-tight text-foreground">
                {approvalToView?.subjectType === "EVENT_PLAN"
                  ? "Event concept"
                  : approvalToView?.title}
              </h1>
              {approvalToView?.description ? (
                <p className="m-0 mt-2 max-w-2xl text-sm text-foreground-muted">
                  {approvalToView.description}
                </p>
              ) : null}
              <div className="mt-8">
                {portal.approvals
                  .filter((approval) => approval.id === approvalToView.id)
                  .map((approval) => {
                    const isPending =
                      approval.status === "SENT" && !approval.expired;
                    const isEditing = selectedApprovalId === approval.id;
                    return (
                      <article
                        key={approval.id}
                        className="grid max-w-6xl gap-8 lg:grid-cols-3 lg:gap-8"
                      >
                        <div className="min-w-0 rounded-lg border border-border bg-surface p-5 sm:p-8 lg:col-span-2">
                          {approval.snapshotJson ? (
                            <div>
                              {approval.subjectType === "EVENT_PLAN" ? (
                                <ConceptApprovalSummary
                                  json={approval.snapshotJson}
                                />
                              ) : (
                                <SnapshotSection json={approval.snapshotJson} />
                              )}
                            </div>
                          ) : (
                            <p className="m-0 text-sm text-foreground-muted">
                              No supporting document was included with this
                              request.
                            </p>
                          )}
                        </div>
                        <aside className="order-first h-fit rounded-lg border border-border bg-surface p-5 lg:order-last lg:sticky lg:top-6">
                          <Icon
                            className={
                              approval.status === "APPROVED"
                                ? "text-success"
                                : "text-foreground-muted"
                            }
                            name={
                              approval.status === "APPROVED"
                                ? "CheckCircle2"
                                : "ClipboardText"
                            }
                            size={22}
                          />
                          <h2 className="m-0 mt-3 text-lg font-semibold text-foreground">
                            {isPending
                              ? "Your decision"
                              : approval.expired
                                ? "Request expired"
                                : (STATUS_LABEL[approval.status] ??
                                  "Response recorded")}
                          </h2>
                          {approval.decidedAt ? (
                            <p className="m-0 mt-1 text-sm text-foreground-muted">
                              Recorded {formatDate(approval.decidedAt)}
                            </p>
                          ) : isPending &&
                            (approval.dueDate || approval.expiresAt) ? (
                            <p className="m-0 mt-1 text-sm text-foreground-muted">
                              {approval.dueDate
                                ? `Due ${formatDate(approval.dueDate)}`
                                : `Link valid until ${formatDate(approval.expiresAt)}`}
                            </p>
                          ) : null}
                          {!isPending && approval.decisionComment ? (
                            <p className="m-0 mt-5 text-sm leading-relaxed text-foreground">
                              {approval.decisionComment}
                            </p>
                          ) : null}
                          {isPending ? (
                            <div className="mt-5 space-y-2">
                              {(Object.keys(DECISION_CONFIG) as Decision[]).map(
                                (decision) => {
                                  const config = DECISION_CONFIG[decision];
                                  return (
                                    <ActionButton
                                      key={decision}
                                      className="w-full justify-center"
                                      type="button"
                                      variant={
                                        isEditing &&
                                        selectedDecision === decision
                                          ? config.variant
                                          : decision === "APPROVED"
                                            ? "primary"
                                            : "outline"
                                      }
                                      onClick={() =>
                                        beginDecision(approval.id, decision)
                                      }
                                    >
                                      {config.label}
                                    </ActionButton>
                                  );
                                },
                              )}
                              {isEditing && selectedDecision ? (
                                <FormControl className="pt-3">
                                  <FormControlLabel
                                    className="mb-2 block text-sm font-medium text-foreground"
                                    htmlFor={`approval-comment-${approval.id}`}
                                  >
                                    {selectedDecision === "APPROVED"
                                      ? "Approval note (optional)"
                                      : "Explain your response"}
                                  </FormControlLabel>
                                  <TextAreaInput
                                    aria-invalid={Boolean(formError)}
                                    className="min-h-28 resize-y bg-surface"
                                    id={`approval-comment-${approval.id}`}
                                    placeholder={
                                      DECISION_CONFIG[selectedDecision]
                                        .placeholder
                                    }
                                    value={comment}
                                    onChange={(event) => {
                                      setComment(event.target.value);
                                      setFormError(null);
                                    }}
                                  />
                                  {formError ? (
                                    <p
                                      className="mt-2 text-sm text-danger"
                                      role="alert"
                                    >
                                      {formError}
                                    </p>
                                  ) : null}
                                  {submitDecision.isError ? (
                                    <p
                                      className="mt-2 text-sm text-danger"
                                      role="alert"
                                    >
                                      {submitDecision.error instanceof Error
                                        ? submitDecision.error.message
                                        : "Your response could not be recorded. Please try again."}
                                    </p>
                                  ) : null}
                                  <div className="mt-4 flex flex-wrap gap-2">
                                    <ActionButton
                                      type="button"
                                      isDisabled={submitDecision.isPending}
                                      isLoading={submitDecision.isPending}
                                      onClick={() => submit(approval.id)}
                                    >
                                      {submitDecision.isPending
                                        ? "Submitting…"
                                        : selectedDecision === "APPROVED"
                                          ? "Confirm approval"
                                          : selectedDecision ===
                                              "CHANGES_REQUESTED"
                                            ? "Send change request"
                                            : "Reject request"}
                                    </ActionButton>
                                    <ActionButton
                                      type="button"
                                      variant="ghost"
                                      onClick={() => {
                                        setSelectedApprovalId(null);
                                        setSelectedDecision(null);
                                        setComment("");
                                        setFormError(null);
                                      }}
                                    >
                                      Cancel
                                    </ActionButton>
                                  </div>
                                </FormControl>
                              ) : null}
                            </div>
                          ) : null}
                        </aside>
                      </article>
                    );
                  })}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
