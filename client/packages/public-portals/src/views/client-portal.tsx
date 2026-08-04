"use client";

import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import { Separator } from "@eventorch/ui/components/separator";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useClientPortal,
  useSubmitClientDecision,
} from "../hooks/use-client-portal";
import type {
  ClientPortalApprovalStatus,
  ClientPortalDecisionPayload,
  ClientPortalReviewStatus,
} from "../types/client-portal";
import { ConceptApprovalSummary } from "./concept-approval-summary";

type Decision = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

const STATUS_BADGE: Partial<
  Record<
    ClientPortalApprovalStatus,
    {
      readonly label: string;
      readonly variant: "outline" | "info" | "warning" | "success" | "danger";
    }
  >
> = {
  SENT: { label: "Awaiting response", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "info" },
  REJECTED: { label: "Rejected", variant: "danger" },
  WITHDRAWN: { label: "Withdrawn", variant: "outline" },
  EXPIRED: { label: "Expired", variant: "outline" },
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

const REVIEW_STATUS_BADGE: Record<
  ClientPortalReviewStatus,
  {
    readonly label: string;
    readonly variant: "info" | "success" | "warning";
  }
> = {
  PENDING: { label: "Awaiting response", variant: "info" },
  APPROVED: { label: "Confirmed", variant: "success" },
  CHANGES_REQUESTED: { label: "Changes requested", variant: "warning" },
};

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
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
  const entries = Object.entries(parsed as Record<string, unknown>).slice(
    0,
    12,
  );
  if (entries.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-foreground-muted">
        Snapshot
      </p>
      <div className="divide-y divide-rule rounded-xl border border-border bg-surface">
        {entries.map(([key, value]) => (
          <div key={key} className="flex gap-3 px-4 py-2.5">
            <span className="w-32 shrink-0 text-xs text-foreground-muted">
              {key.replace(/_/g, " ")}
            </span>
            <span className="min-w-0 flex-1 text-xs text-foreground">
              {typeof value === "string" || typeof value === "number"
                ? String(value)
                : JSON.stringify(value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Root view for the client-facing stakeholder portal (a magic-link page, no
// app shell) — shows the event's active brief/concept review loops plus any
// open approval requests, and lets the client approve, request changes, or
// reject each one directly from this page.
export function ClientPortal({ token }: { readonly token: string }) {
  const { data: portal, isLoading, isError } = useClientPortal(token);
  const submitDecision = useSubmitClientDecision(token);
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | null>(
    null,
  );
  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(
    null,
  );
  const [comment, setComment] = useState("");

  function beginDecision(approvalId: string, decision: Decision) {
    setSelectedApprovalId(approvalId);
    setSelectedDecision(decision);
    setComment("");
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
      return;
    }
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

  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center px-4 sm:px-6">
          <span className="grid size-7 place-items-center rounded-md bg-foreground font-serif text-sm italic text-surface">
            e
          </span>
          <span className="ml-2 font-serif text-base font-medium italic tracking-tight text-foreground">
            Event
            <span className="not-italic font-normal text-primary">orch</span>
          </span>
          <span className="ml-3 text-xs text-foreground-muted">· Client Portal</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : null}

        {isError && !isLoading ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <Icon
              className="mx-auto mb-3 text-foreground-muted"
              name="AlertCircle"
              size={32}
            />
            <h1 className="font-serif text-lg font-semibold text-foreground">
              Portal not found
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              This stakeholder link may be invalid or has been revoked.
            </p>
          </div>
        ) : null}

        {!isLoading && !isError && portal ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground-muted">
                    Stakeholder workspace
                  </p>
                  <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground">
                    {portal.eventName}
                  </h1>
                  <p className="mt-2 text-sm text-foreground-muted">
                    {portal.stakeholderName
                      ? `${portal.stakeholderName}, review and respond to the planner's requests here.`
                      : "Review and respond to the planner's requests here."}
                  </p>
                </div>
                <Badge
                  className="text-xs"
                  variant={
                    portal.accessStatus === "ACTIVE" ? "success" : "warning"
                  }
                >
                  {portal.accessStatus === "ACTIVE"
                    ? "Portal active"
                    : "Invitation sent"}
                </Badge>
              </div>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground-muted">
                    Review loops
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-foreground">
                    Brief and concept reviews
                  </h2>
                </div>
              </div>

              {portal.reviews.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
                  <Icon
                    className="mx-auto mb-3 text-foreground-muted"
                    name="ClipboardList"
                    size={28}
                  />
                  <h3 className="text-lg font-semibold text-foreground">
                    No active review loops
                  </h3>
                  <p className="mt-1 text-sm text-foreground-muted">
                    Understanding and big idea reviews will appear here when
                    sent.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {portal.reviews.map((review) => {
                    const route =
                      review.reviewType === "BIG_IDEA"
                        ? `/client/${token}/reviews/big-idea/${review.reviewToken}`
                        : `/client/${token}/reviews/brief-understanding/${review.reviewToken}`;
                    const badge = REVIEW_STATUS_BADGE[review.status];
                    return (
                      <section
                        key={review.reviewToken}
                        className="rounded-2xl border border-border bg-surface p-6"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xl font-semibold text-foreground">
                              {review.title}
                            </h3>
                            <p className="mt-2 text-sm text-foreground-muted">
                              Complete this review inside the client portal.
                            </p>
                          </div>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-3 text-xs text-foreground-muted">
                          {review.expiresAt ? (
                            <span>
                              Expires {formatDate(review.expiresAt) ?? "soon"}
                            </span>
                          ) : null}
                          {review.expired ? <span>Expired</span> : null}
                        </div>
                        {review.clientComment ? (
                          <div className="mt-4 rounded-xl border border-border bg-surface p-4">
                            <p className="text-xs font-semibold text-foreground-muted">
                              Latest feedback
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                              {review.clientComment}
                            </p>
                          </div>
                        ) : null}
                        <div className="mt-5">
                          <MainButton href={route}>
                            {review.status === "PENDING"
                              ? "Open review"
                              : "View review"}
                          </MainButton>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </section>

            {portal.approvals.length === 0 ? (
              <section className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
                <Icon
                  className="mx-auto mb-3 text-foreground-muted"
                  name="ClipboardList"
                  size={28}
                />
                <h2 className="text-lg font-semibold text-foreground">
                  No active requests
                </h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  New approvals and stakeholder decisions will appear here.
                </p>
              </section>
            ) : (
              <div className="space-y-4">
                {portal.approvals.map((approval) => {
                  const statusBadge = STATUS_BADGE[approval.status];
                  const isPending =
                    approval.status === "SENT" && !approval.expired;
                  const isEditing = selectedApprovalId === approval.id;
                  return (
                    <section
                      key={approval.id}
                      className="rounded-2xl border border-border bg-surface p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-2">
                          <h2 className="text-xl font-semibold text-foreground">
                            {approval.title}
                          </h2>
                          {approval.description ? (
                            <p className="max-w-3xl text-sm leading-relaxed text-foreground-muted">
                              {approval.description}
                            </p>
                          ) : null}
                        </div>
                        {statusBadge ? (
                          <Badge
                            className="text-xs"
                            variant={statusBadge.variant}
                          >
                            {statusBadge.label}
                          </Badge>
                        ) : null}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-3 text-xs text-foreground-muted">
                        {approval.dueDate ? (
                          <span>Due {formatDate(approval.dueDate)}</span>
                        ) : null}
                        {approval.decidedAt ? (
                          <span>
                            Responded {formatDate(approval.decidedAt)}
                          </span>
                        ) : null}
                        {approval.expiresAt ? (
                          <span>
                            Portal link valid until{" "}
                            {formatDate(approval.expiresAt)}
                          </span>
                        ) : null}
                      </div>

                      {approval.snapshotJson ? (
                        <div className="mt-5">
                          {approval.subjectType === "EVENT_PLAN" ? (
                            <ConceptApprovalSummary
                              json={approval.snapshotJson}
                            />
                          ) : (
                            <SnapshotSection json={approval.snapshotJson} />
                          )}
                        </div>
                      ) : null}

                      {!isPending && approval.decisionComment ? (
                        <div className="mt-5 rounded-xl border border-border bg-surface p-4">
                          <p className="text-xs font-semibold text-foreground-muted">
                            Response note
                          </p>
                          <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                            {approval.decisionComment}
                          </p>
                        </div>
                      ) : null}

                      {isPending ? (
                        <div className="mt-5 space-y-4">
                          <Separator />
                          <div className="flex flex-wrap gap-2">
                            {(Object.keys(DECISION_CONFIG) as Decision[]).map(
                              (decision) => {
                                const config = DECISION_CONFIG[decision];
                                return (
                                  <MainButton
                                    key={decision}
                                    type="button"
                                    variant={config.variant}
                                    onClick={() =>
                                      beginDecision(approval.id, decision)
                                    }
                                  >
                                    {config.label}
                                  </MainButton>
                                );
                              },
                            )}
                          </div>

                          {isEditing && selectedDecision ? (
                            <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
                              <Textarea
                                className="min-h-28 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted"
                                placeholder={
                                  DECISION_CONFIG[selectedDecision].placeholder
                                }
                                value={comment}
                                onChange={(event) =>
                                  setComment(event.target.value)
                                }
                              />
                              <div className="flex flex-wrap gap-2">
                                <MainButton
                                  type="button"
                                  isDisabled={submitDecision.isPending}
                                  isLoading={submitDecision.isPending}
                                  onClick={() => submit(approval.id)}
                                >
                                  {submitDecision.isPending
                                    ? "Submitting…"
                                    : "Submit response"}
                                </MainButton>
                                <MainButton
                                  type="button"
                                  variant="ghost"
                                  onClick={() => {
                                    setSelectedApprovalId(null);
                                    setSelectedDecision(null);
                                    setComment("");
                                  }}
                                >
                                  Cancel
                                </MainButton>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
