"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@eventorch/ui/components/button";
import { Badge } from "@eventorch/ui/components/badge";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Separator } from "@eventorch/ui/components/separator";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useVendorProposalPortal,
  useVendorPortalRespond,
} from "../../hooks/use-vendor-portal";
import type {
  VendorPortalStatus,
  VendorPortalResponsePayload,
} from "../../types/vendor-portal";

type Decision = "ACCEPTED" | "DECLINED";

const TERMINAL_CONFIG: Partial<
  Record<
    VendorPortalStatus,
    { icon: string; heading: string; body: string; tone: string }
  >
> = {
  ACCEPTED: {
    icon: "CheckCircle",
    heading: "You've accepted this proposal",
    body: "The event planner has been notified. They will be in touch with next steps.",
    tone: "text-success",
  },
  DECLINED: {
    icon: "XCircle",
    heading: "You've declined this proposal",
    body: "The event planner has been notified.",
    tone: "text-ink-4",
  },
};

function formatCurrency(amount: number, currency: string | null): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency ?? "GBP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function VendorPortal() {
  const params = useParams<{ readonly token?: string }>();
  const token = typeof params.token === "string" ? params.token : undefined;

  const { data: portal, isLoading, isError } = useVendorProposalPortal(token);
  const respond = useVendorPortalRespond(token);

  const [selectedDecision, setSelectedDecision] = useState<Decision | null>(
    null,
  );
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit() {
    if (!selectedDecision) return;
    const payload: VendorPortalResponsePayload = {
      decision: selectedDecision,
      comment: comment.trim() || null,
    };
    respond.mutate(payload, {
      onSuccess: () => setSubmitted(true),
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-paper">
      {/* Branded header */}
      <header className="border-b border-rule bg-paper/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4 sm:px-6">
          <span className="grid size-7 place-items-center rounded-md bg-ink font-serif text-sm italic text-paper">
            e
          </span>
          <span className="ml-2 font-serif text-base font-medium italic tracking-tight text-ink">
            Event
            <span className="not-italic font-normal text-accent">orch</span>
          </span>
          <span className="ml-3 text-xs text-ink-5">· Vendor Portal</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Loading */}
        {isLoading && (
          <div className="space-y-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-40 rounded-xl" />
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
              This vendor link may be invalid or has already been removed.
            </p>
          </div>
        )}

        {/* Expired */}
        {!isLoading && !isError && portal?.expired && (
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
              Please contact the event organiser if you believe this is an
              error.
            </p>
          </div>
        )}

        {/* Terminal states */}
        {!isLoading &&
          !isError &&
          portal &&
          !portal.expired &&
          portal.status !== "PENDING" && (
            <div className="space-y-6">
              {TERMINAL_CONFIG[portal.status] && (
                <div className="rounded-xl border border-rule bg-eo-card p-8 text-center">
                  <Icon
                    className={`mx-auto mb-3 ${TERMINAL_CONFIG[portal.status]!.tone}`}
                    name={
                      TERMINAL_CONFIG[portal.status]!.icon as Parameters<
                        typeof Icon
                      >[0]["name"]
                    }
                    size={32}
                  />
                  <h1 className="font-serif text-lg font-semibold text-ink">
                    {TERMINAL_CONFIG[portal.status]!.heading}
                  </h1>
                  <p className="mt-1 text-sm text-ink-4">
                    {TERMINAL_CONFIG[portal.status]!.body}
                  </p>
                </div>
              )}

              {/* Proposal summary for context */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-ink-5">
                  Proposal summary
                </p>
                <h2 className="font-serif text-base font-semibold text-ink">
                  {portal.proposalTitle}
                </h2>
                <p className="mt-1 text-sm text-ink-4">{portal.serviceName}</p>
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

        {/* Active proposal — decision form */}
        {!isLoading &&
          !isError &&
          portal &&
          !portal.expired &&
          portal.status === "PENDING" &&
          !submitted && (
            <div className="space-y-6">
              {/* Greeting */}
              {portal.vendorName ? (
                <p className="text-sm text-ink-4">
                  Hello,{" "}
                  <span className="font-medium text-ink">
                    {portal.vendorName}
                  </span>{" "}
                  — you have a proposal awaiting your response.
                </p>
              ) : (
                <p className="text-sm text-ink-4">
                  You have a proposal awaiting your response.
                </p>
              )}

              {/* Proposal card */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <div className="flex items-start justify-between gap-3">
                  <h1 className="font-serif text-xl font-semibold text-ink">
                    {portal.proposalTitle}
                  </h1>
                  <Badge className="shrink-0 text-xs" variant="warning">
                    Awaiting response
                  </Badge>
                </div>

                {/* Event context */}
                {(portal.eventName || portal.organizerName) && (
                  <div className="mt-4 space-y-1">
                    {portal.eventName && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-24 shrink-0 text-xs text-ink-5">
                          Event
                        </span>
                        <span className="font-medium text-ink">
                          {portal.eventName}
                        </span>
                      </div>
                    )}
                    {portal.eventDate && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-24 shrink-0 text-xs text-ink-5">
                          Date
                        </span>
                        <span className="text-ink">
                          {formatDate(portal.eventDate)}
                        </span>
                      </div>
                    )}
                    {portal.organizerName && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="w-24 shrink-0 text-xs text-ink-5">
                          Organiser
                        </span>
                        <span className="text-ink">{portal.organizerName}</span>
                      </div>
                    )}
                  </div>
                )}

                <Separator className="my-4" />

                {/* Service requirement */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">
                      {portal.serviceName}
                    </span>
                    <Badge className="text-xs" variant="secondary">
                      {portal.serviceCategory}
                    </Badge>
                  </div>
                  {portal.serviceDescription && (
                    <p className="text-sm leading-relaxed text-ink-4">
                      {portal.serviceDescription}
                    </p>
                  )}
                </div>

                {/* Scope and amount */}
                {(portal.proposedScope || portal.proposedAmount != null) && (
                  <>
                    <Separator className="my-4" />
                    <div className="space-y-2">
                      {portal.proposedScope && (
                        <div>
                          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-ink-5">
                            Scope
                          </p>
                          <p className="text-sm leading-relaxed text-ink-4">
                            {portal.proposedScope}
                          </p>
                        </div>
                      )}
                      {portal.proposedAmount != null && (
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                            Proposed value
                          </span>
                          <span className="font-serif text-lg font-semibold text-ink">
                            {formatCurrency(
                              portal.proposedAmount,
                              portal.currency,
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {portal.dueDate && (
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rule bg-eo-card px-3 py-1.5 text-xs text-ink-4">
                    <Icon name="Calendar" size={12} />
                    Response requested by{" "}
                    <span className="font-medium text-ink">
                      {formatDate(portal.dueDate)}
                    </span>
                  </div>
                )}
              </div>

              {/* Decision section */}
              <div className="rounded-xl border border-rule bg-paper p-6">
                <p className="mb-4 text-sm font-semibold text-ink">
                  Your response
                </p>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant={
                      selectedDecision === "ACCEPTED" ? "primary" : "outline"
                    }
                    className={
                      selectedDecision === "ACCEPTED"
                        ? "ring-2 ring-offset-1"
                        : ""
                    }
                    onClick={() =>
                      setSelectedDecision(
                        selectedDecision === "ACCEPTED" ? null : "ACCEPTED",
                      )
                    }
                  >
                    Accept proposal
                  </Button>
                  <Button
                    size="sm"
                    variant={
                      selectedDecision === "DECLINED"
                        ? "destructive"
                        : "outline"
                    }
                    className={
                      selectedDecision === "DECLINED"
                        ? "ring-2 ring-offset-1"
                        : ""
                    }
                    onClick={() =>
                      setSelectedDecision(
                        selectedDecision === "DECLINED" ? null : "DECLINED",
                      )
                    }
                  >
                    Decline
                  </Button>
                </div>

                {selectedDecision && (
                  <div className="mt-4 space-y-3">
                    <Separator />
                    <div className="space-y-1.5">
                      <label
                        className="text-xs font-medium text-ink-4"
                        htmlFor="vendor-comment"
                      >
                        {selectedDecision === "ACCEPTED"
                          ? "Comments or questions"
                          : "Reason for declining"}
                        <span className="text-ink-5"> (optional)</span>
                      </label>
                      <textarea
                        id="vendor-comment"
                        autoFocus
                        className="w-full rounded-lg border border-rule bg-eo-card px-3 py-2 text-sm text-ink placeholder:text-ink-5 focus:border-accent focus:outline-none"
                        placeholder={
                          selectedDecision === "ACCEPTED"
                            ? "Any questions or notes for the planner…"
                            : "Let the planner know why you're declining…"
                        }
                        rows={3}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                    </div>

                    <Button
                      disabled={respond.isPending}
                      variant={
                        selectedDecision === "ACCEPTED"
                          ? "primary"
                          : "destructive"
                      }
                      onClick={handleSubmit}
                    >
                      {respond.isPending
                        ? "Submitting…"
                        : selectedDecision === "ACCEPTED"
                          ? "Confirm acceptance"
                          : "Confirm decline"}
                    </Button>
                  </div>
                )}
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
