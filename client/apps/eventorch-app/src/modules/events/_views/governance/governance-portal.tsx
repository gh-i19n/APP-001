"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@eventorch/ui/components/button";
import { Badge } from "@eventorch/ui/components/badge";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Separator } from "@eventorch/ui/components/separator";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useGovernanceApproval,
  useSubmitDecision,
} from "../../hooks/use-governance";
import type {
  GovernanceDecisionPayload,
  ApprovalStatus,
} from "../../types/approval";

type Decision = "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";

const DECISION_CONFIG: Record<
  Decision,
  {
    label: string;
    variant: "primary" | "destructive" | "outline";
    placeholder: string;
  }
> = {
  APPROVED: {
    label: "Approve",
    variant: "primary",
    placeholder: "Optional comments…",
  },
  CHANGES_REQUESTED: {
    label: "Request Changes",
    variant: "outline",
    placeholder: "Describe the changes you need…",
  },
  REJECTED: {
    label: "Reject",
    variant: "destructive",
    placeholder: "Reason for rejection (required)…",
  },
};

const TERMINAL_STATUS: Partial<
  Record<
    ApprovalStatus,
    { icon: string; heading: string; body: string; tone: string }
  >
> = {
  APPROVED: {
    icon: "CheckCircle",
    heading: "Response recorded — Approved",
    body: "Thank you. Your approval has been submitted.",
    tone: "text-success",
  },
  CHANGES_REQUESTED: {
    icon: "AlertCircle",
    heading: "Response recorded — Changes Requested",
    body: "Thank you. Your request for changes has been submitted.",
    tone: "text-warning",
  },
  REJECTED: {
    icon: "XCircle",
    heading: "Response recorded — Rejected",
    body: "Thank you. Your rejection has been submitted.",
    tone: "text-danger",
  },
  WITHDRAWN: {
    icon: "XCircle",
    heading: "Request withdrawn",
    body: "This approval request has been withdrawn by the event planner.",
    tone: "text-ink-4",
  },
};

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function SnapshotSection({ json }: { json: string }) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  const entries = Object.entries(parsed as Record<string, unknown>).slice(
    0,
    12,
  );
  if (entries.length === 0) return null;

  return (
    <div className="mt-6">
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
        Snapshot
      </p>
      <div className="divide-y divide-rule rounded-xl border border-rule bg-eo-card">
        {entries.map(([key, value]) => (
          <div key={key} className="flex gap-3 px-4 py-2.5">
            <span className="w-36 shrink-0 text-xs text-ink-5">
              {key.replace(/_/g, " ")}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs text-ink">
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

export function GovernancePortal() {
  const params = useParams<{ readonly token?: string }>();
  const token = typeof params.token === "string" ? params.token : undefined;

  const { data: approval, isLoading, isError } = useGovernanceApproval(token);
  const submitDecision = useSubmitDecision(token);

  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(
    null,
  );
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit() {
    if (!selectedDecision) return;
    if (selectedDecision === "REJECTED" && !comment.trim()) return;
    const payload: GovernanceDecisionPayload = {
      decision: selectedDecision,
      comment: comment.trim() || null,
    };
    submitDecision.mutate(payload, {
      onSuccess: () => setSubmitted(true),
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-paper">
      {/* Minimal branded header */}
      <header className="border-b border-rule bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4 sm:px-6">
          <span className="grid size-7 place-items-center rounded-md bg-ink font-serif text-sm italic text-paper">
            e
          </span>
          <span className="ml-2 font-serif text-base font-medium italic tracking-tight text-ink">
            Event
            <span className="not-italic font-normal text-accent">orch</span>
          </span>
          <span className="ml-3 text-xs text-ink-5">· Client Portal</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Loading */}
        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-10 w-48" />
          </div>
        )}

        {/* Error / not found */}
        {isError && !isLoading && (
          <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
            <Icon
              className="mx-auto mb-3 text-ink-5"
              name="AlertCircle"
              size={32}
            />
            <h1 className="font-serif text-lg font-semibold text-ink">
              Link not found
            </h1>
            <p className="mt-1 text-sm text-ink-4">
              This approval link may be invalid or has already been removed.
            </p>
          </div>
        )}

        {/* Expired */}
        {!isLoading && !isError && approval?.expired && (
          <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
            <Icon
              className="mx-auto mb-3 text-ink-5"
              name="AlertTriangle"
              size={32}
            />
            <h1 className="font-serif text-lg font-semibold text-ink">
              This link has expired
            </h1>
            <p className="mt-1 text-sm text-ink-4">
              Please contact the event planner to request a new approval link.
            </p>
          </div>
        )}

        {/* Terminal states (already decided / withdrawn) */}
        {!isLoading &&
          !isError &&
          approval &&
          !approval.expired &&
          approval.status !== "SENT" && (
            <div className="space-y-6">
              {TERMINAL_STATUS[approval.status] ? (
                <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
                  <Icon
                    className={`mx-auto mb-3 ${TERMINAL_STATUS[approval.status]!.tone}`}
                    name={
                      TERMINAL_STATUS[approval.status]!.icon as Parameters<
                        typeof Icon
                      >[0]["name"]
                    }
                    size={32}
                  />
                  <h1 className="font-serif text-lg font-semibold text-ink">
                    {TERMINAL_STATUS[approval.status]!.heading}
                  </h1>
                  <p className="mt-1 text-sm text-ink-4">
                    {TERMINAL_STATUS[approval.status]!.body}
                  </p>
                </div>
              ) : null}

              {/* Still show details for context */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-ink-5">
                  Request details
                </p>
                <h2 className="font-serif text-base font-semibold text-ink">
                  {approval.title}
                </h2>
                {approval.description ? (
                  <p className="mt-2 text-sm leading-relaxed text-ink-4">
                    {approval.description}
                  </p>
                ) : null}
              </div>
            </div>
          )}

        {/* Success — just submitted */}
        {!isLoading && !isError && submitted && (
          <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
            <Icon
              className="mx-auto mb-3 text-success"
              name="CheckCircle"
              size={32}
            />
            <h1 className="font-serif text-lg font-semibold text-ink">
              Response submitted
            </h1>
            <p className="mt-1 text-sm text-ink-4">
              Thank you — the event planner has been notified.
            </p>
          </div>
        )}

        {/* Active approval — decision form */}
        {!isLoading &&
          !isError &&
          approval &&
          !approval.expired &&
          approval.status === "SENT" &&
          !submitted && (
            <div className="space-y-6">
              {/* Greeting */}
              {approval.recipientName ? (
                <p className="text-sm text-ink-4">
                  Hello,{" "}
                  <span className="font-medium text-ink">
                    {approval.recipientName}
                  </span>{" "}
                  — you have an approval request awaiting your response.
                </p>
              ) : (
                <p className="text-sm text-ink-4">
                  You have an approval request awaiting your response.
                </p>
              )}

              {/* Approval card */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <div className="flex items-start justify-between gap-3">
                  <h1 className="font-serif text-xl font-semibold text-ink">
                    {approval.title}
                  </h1>
                  <Badge className="shrink-0 text-xs" variant="warning">
                    Awaiting response
                  </Badge>
                </div>

                {approval.description ? (
                  <p className="mt-3 text-sm leading-relaxed text-ink-4">
                    {approval.description}
                  </p>
                ) : null}

                {approval.dueDate ? (
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rule bg-eo-card px-3 py-1.5 text-xs text-ink-4">
                    <Icon name="Calendar" size={12} />
                    Response requested by{" "}
                    <span className="font-medium text-ink">
                      {formatDate(approval.dueDate)}
                    </span>
                  </div>
                ) : null}

                {approval.snapshotJson ? (
                  <SnapshotSection json={approval.snapshotJson} />
                ) : null}
              </div>

              {/* Decision section */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <p className="mb-4 text-sm font-semibold text-ink">
                  Your decision
                </p>

                <div className="flex flex-wrap gap-2">
                  {(Object.keys(DECISION_CONFIG) as Decision[]).map(
                    (decision) => {
                      const config = DECISION_CONFIG[decision];
                      const isSelected = selectedDecision === decision;
                      return (
                        <Button
                          key={decision}
                          size="sm"
                          variant={isSelected ? config.variant : "outline"}
                          className={isSelected ? "ring-2 ring-offset-1" : ""}
                          onClick={() =>
                            setSelectedDecision(isSelected ? null : decision)
                          }
                        >
                          {config.label}
                        </Button>
                      );
                    },
                  )}
                </div>

                {selectedDecision ? (
                  <div className="mt-4 space-y-3">
                    <Separator />
                    <div className="space-y-1.5">
                      <label
                        className="text-xs font-medium text-ink-4"
                        htmlFor="decision-comment"
                      >
                        Comments
                        {selectedDecision === "REJECTED" && (
                          <span className="text-danger"> *</span>
                        )}
                        {selectedDecision !== "REJECTED" && (
                          <span className="text-ink-5"> (optional)</span>
                        )}
                      </label>
                      <textarea
                        id="decision-comment"
                        autoFocus
                        className="w-full rounded-lg border border-rule bg-eo-card px-3 py-2 text-sm text-ink placeholder:text-ink-5 focus:border-accent focus:outline-none"
                        placeholder={
                          DECISION_CONFIG[selectedDecision].placeholder
                        }
                        rows={4}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                    </div>

                    <Button
                      disabled={
                        submitDecision.isPending ||
                        (selectedDecision === "REJECTED" && !comment.trim())
                      }
                      variant="primary"
                      onClick={handleSubmit}
                    >
                      {submitDecision.isPending
                        ? "Submitting…"
                        : "Submit response"}
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          )}
      </main>

      <footer className="border-t border-rule py-6 text-center text-xs text-ink-5">
        Powered by Eventorch
      </footer>
    </div>
  );
}
