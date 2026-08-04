"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { useState } from "react";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Separator } from "@eventorch/ui/components/separator";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import {
  useDeclineVendorRequest,
  useSubmitVendorQuote,
  useVendorPortal,
} from "../hooks/use-vendor-portal";
import type {
  VendorPortalRequestView,
  VendorQuotePayload,
  VendorRequestStatus,
} from "../types/vendor-portal";

const STATUS_COPY: Partial<
  Record<VendorRequestStatus, { heading: string; body: string; tone: string }>
> = {
  ACCEPTED: {
    heading: "Quote submitted",
    body: "Your quote is with the planning team.",
    tone: "text-success",
  },
  DECLINED: {
    heading: "Request declined",
    body: "The planning team has been notified.",
    tone: "text-foreground-muted",
  },
};

function statusVariant(status: VendorRequestStatus) {
  if (status === "PENDING") return "warning" as const;
  if (status === "ACCEPTED") return "success" as const;
  return "outline" as const;
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatCurrency(amount: number, currency: string | null): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency ?? "GBP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function VendorPortal({ token }: { readonly token: string }) {
  const { data: portal, isLoading, isError } = useVendorPortal(token);
  const submitQuote = useSubmitVendorQuote(token);
  const declineRequest = useDeclineVendorRequest(token);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    title: "",
    proposedAmount: "",
    currency: "GBP",
    proposedScope: "",
    terms: "",
    declineComment: "",
  });

  function openRequest(request: VendorPortalRequestView) {
    setActiveRequestId(request.invitationId);
    setQuoteForm({
      title: `${request.serviceName} quote`,
      proposedAmount: "",
      currency: "GBP",
      proposedScope: "",
      terms: "",
      declineComment: "",
    });
  }

  function buildQuotePayload(): VendorQuotePayload {
    const parsedAmount = Number.parseFloat(quoteForm.proposedAmount);
    return {
      title: quoteForm.title.trim(),
      proposedAmount: Number.isFinite(parsedAmount) ? parsedAmount : null,
      currency: quoteForm.currency.trim() || "GBP",
      proposedScope: quoteForm.proposedScope.trim() || null,
      terms: quoteForm.terms.trim() || null,
    };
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
          <span className="ml-3 text-xs text-foreground-muted">· Vendor Portal</span>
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
              This vendor link may be invalid or has been revoked.
            </p>
          </div>
        ) : null}

        {!isLoading && !isError && portal ? (
          <div className="space-y-6">
            <section className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-foreground-muted">
                    Vendor workspace
                  </p>
                  <h1 className="mt-1 font-serif text-2xl font-semibold text-foreground">
                    {portal.eventName}
                  </h1>
                  <p className="mt-2 text-sm text-foreground-muted">
                    {portal.vendorName
                      ? `${portal.vendorName}, review request details and submit your quote from one place.`
                      : "Review request details and submit your quote from one place."}
                  </p>
                </div>
                {portal.eventDate ? (
                  <Badge className="text-xs" variant="outline">
                    Event date {formatDate(portal.eventDate)}
                  </Badge>
                ) : null}
              </div>
            </section>

            {portal.requests.length === 0 ? (
              <section className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
                <Icon
                  className="mx-auto mb-3 text-foreground-muted"
                  name="ClipboardList"
                  size={28}
                />
                <h2 className="text-lg font-semibold text-foreground">
                  No active vendor requests
                </h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  New sourcing requests and assignments will appear here.
                </p>
              </section>
            ) : (
              <div className="space-y-4">
                {portal.requests.map((request) => {
                  const isActive = activeRequestId === request.invitationId;
                  const canRespond =
                    request.invitationStatus === "PENDING" &&
                    request.quote == null;
                  const statusCopy = STATUS_COPY[request.invitationStatus];
                  return (
                    <section
                      key={request.invitationId}
                      className="rounded-2xl border border-border bg-surface p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-semibold text-foreground">
                              {request.serviceName}
                            </h2>
                            <Badge className="text-xs" variant="secondary">
                              {request.serviceCategory}
                            </Badge>
                          </div>
                          {request.serviceDescription ? (
                            <p className="max-w-3xl text-sm leading-relaxed text-foreground-muted">
                              {request.serviceDescription}
                            </p>
                          ) : null}
                        </div>
                        <Badge
                          className="text-xs"
                          variant={statusVariant(request.invitationStatus)}
                        >
                          {request.invitationStatus === "PENDING"
                            ? "Awaiting quote"
                            : request.invitationStatus === "ACCEPTED"
                              ? "Quote submitted"
                              : request.invitationStatus === "DECLINED"
                                ? "Declined"
                                : "Expired"}
                        </Badge>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-3 text-xs text-foreground-muted">
                        {request.invitedAt ? (
                          <span>Invited {formatDate(request.invitedAt)}</span>
                        ) : null}
                        {request.respondedAt ? (
                          <span>
                            Responded {formatDate(request.respondedAt)}
                          </span>
                        ) : null}
                        {request.expiresAt ? (
                          <span>
                            Request window until {formatDate(request.expiresAt)}
                          </span>
                        ) : null}
                      </div>

                      {request.quote ? (
                        <div className="mt-5 rounded-xl border border-border bg-surface p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-semibold text-foreground-muted">
                                Submitted quote
                              </p>
                              <h3 className="mt-1 font-medium text-foreground">
                                {request.quote.title}
                              </h3>
                            </div>
                            {request.quote.amount != null ? (
                              <span className="text-lg font-semibold text-foreground">
                                {formatCurrency(
                                  request.quote.amount,
                                  request.quote.currency,
                                )}
                              </span>
                            ) : null}
                          </div>
                          {request.quote.scope ? (
                            <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                              {request.quote.scope}
                            </p>
                          ) : null}
                          {statusCopy ? (
                            <p className={cn("mt-3 text-sm", statusCopy.tone)}>
                              {statusCopy.heading}. {statusCopy.body}
                            </p>
                          ) : null}
                          {request.quote.reviewNotes ? (
                            <p className="mt-2 text-sm text-foreground-muted">
                              Planner note: {request.quote.reviewNotes}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {canRespond ? (
                        <div className="mt-5 space-y-4">
                          <Separator />
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              onClick={() => openRequest(request)}
                            >
                              Submit quote
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => openRequest(request)}
                            >
                              Decline request
                            </Button>
                          </div>

                          {isActive ? (
                            <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
                              <Input
                                placeholder="Quote title"
                                value={quoteForm.title}
                                onChange={(event) =>
                                  setQuoteForm((current) => ({
                                    ...current,
                                    title: event.target.value,
                                  }))
                                }
                              />
                              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                                <Input
                                  placeholder="Amount"
                                  type="number"
                                  value={quoteForm.proposedAmount}
                                  onChange={(event) =>
                                    setQuoteForm((current) => ({
                                      ...current,
                                      proposedAmount: event.target.value,
                                    }))
                                  }
                                />
                                <div className="w-28">
                                  <Input
                                    placeholder="Currency"
                                    value={quoteForm.currency}
                                    onChange={(event) =>
                                      setQuoteForm((current) => ({
                                        ...current,
                                        currency: event.target.value,
                                      }))
                                    }
                                  />
                                </div>
                              </div>
                              <Textarea
                                className="min-h-24 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted"
                                placeholder="Scope of work included in this quote…"
                                value={quoteForm.proposedScope}
                                onChange={(event) =>
                                  setQuoteForm((current) => ({
                                    ...current,
                                    proposedScope: event.target.value,
                                  }))
                                }
                              />
                              <Textarea
                                className="min-h-20 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted"
                                placeholder="Commercial terms, assumptions, or delivery notes…"
                                value={quoteForm.terms}
                                onChange={(event) =>
                                  setQuoteForm((current) => ({
                                    ...current,
                                    terms: event.target.value,
                                  }))
                                }
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  disabled={
                                    submitQuote.isPending ||
                                    !quoteForm.title.trim()
                                  }
                                  onClick={() =>
                                    submitQuote.mutate(
                                      {
                                        invitationId: request.invitationId,
                                        payload: buildQuotePayload(),
                                      },
                                      {
                                        onSuccess: () =>
                                          setActiveRequestId(null),
                                      },
                                    )
                                  }
                                >
                                  {submitQuote.isPending
                                    ? "Submitting…"
                                    : "Send quote"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => setActiveRequestId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>

                              <Separator />

                              <Textarea
                                className="min-h-20 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted"
                                placeholder="Optional note if you want to decline this request…"
                                value={quoteForm.declineComment}
                                onChange={(event) =>
                                  setQuoteForm((current) => ({
                                    ...current,
                                    declineComment: event.target.value,
                                  }))
                                }
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                disabled={declineRequest.isPending}
                                onClick={() =>
                                  declineRequest.mutate(
                                    {
                                      invitationId: request.invitationId,
                                      payload: {
                                        comment:
                                          quoteForm.declineComment.trim() ||
                                          null,
                                      },
                                    },
                                    {
                                      onSuccess: () => setActiveRequestId(null),
                                    },
                                  )
                                }
                              >
                                {declineRequest.isPending
                                  ? "Declining…"
                                  : "Decline request"}
                              </Button>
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
