"use client";

import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import {
  FormControl,
  FormControlLabel,
  TextAreaInput,
  TextInput,
} from "@eventorch/ui/components/form-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import { Tag } from "@eventorch/ui/components/tag";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerDate } from "@eventorch/ui/lib/utils/date-time";
import { useState, type FormEvent } from "react";
import {
  useDeclineVendorRequest,
  useSubmitVendorDeliverable,
  useSubmitVendorQuote,
  useVendorPortal,
} from "../hooks/use-vendor-portal";
import type {
  VendorPortalAwardedServiceView,
  VendorPortalDeliverableView,
  VendorPortalRequestView,
  VendorQuotePayload,
  VendorRequestStatus,
} from "../types/vendor-portal";
import {
  VendorWorkspaceShell,
  type VendorNavigationItem,
} from "./vendor-workspace-shell";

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
  return formatViewerDate(value, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function deliverableStatusLabel(status: VendorPortalDeliverableView["status"]) {
  switch (status) {
    case "DEFINED":
      return "Not started";
    case "IN_PROGRESS":
      return "In progress";
    case "SUBMITTED":
      return "Sent for review";
    case "CHANGES_REQUIRED":
      return "Changes requested";
    case "ACCEPTED":
      return "Accepted";
    case "WAIVED":
      return "No longer required";
  }
}

function canSubmitDeliverable(status: VendorPortalDeliverableView["status"]) {
  return (
    status === "DEFINED" ||
    status === "IN_PROGRESS" ||
    status === "CHANGES_REQUIRED"
  );
}

function nextWorkMessage(service: VendorPortalAwardedServiceView) {
  const nextDeliverable = service.deliverables
    .filter((item) => canSubmitDeliverable(item.status))
    .sort((left, right) =>
      (left.dueDate ?? "9999").localeCompare(right.dueDate ?? "9999"),
    )[0];
  if (nextDeliverable) {
    return {
      title:
        nextDeliverable.status === "CHANGES_REQUIRED"
          ? "The planner asked for a change"
          : `Next: ${nextDeliverable.name}`,
      detail: nextDeliverable.dueDate
        ? `Due ${formatDate(nextDeliverable.dueDate)}`
        : "No due date has been set",
    };
  }
  if (service.deliverables.some((item) => item.status === "SUBMITTED")) {
    return {
      title: "Waiting for planner review",
      detail: "Return here to see the latest status.",
    };
  }
  if (
    service.deliverables.length > 0 &&
    service.deliverables.every(
      (item) => item.status === "ACCEPTED" || item.status === "WAIVED",
    )
  ) {
    return {
      title: "All deliverables are complete",
      detail: "There is nothing waiting for you here.",
    };
  }
  return {
    title: "No deliverables listed yet",
    detail:
      "Check with your event contact if you expected work to be listed here.",
  };
}

function serviceStatusLabel(status: string) {
  const labels: Record<string, string> = {
    AWARDED: "Work awarded",
    CONTRACTED: "Confirmed",
    IN_DELIVERY: "In delivery",
    DELIVERED: "Delivery complete",
    ACCEPTED: "Accepted",
    CLOSED: "Closed",
  };
  return labels[status] ?? "Active service";
}

function safeEvidenceHref(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : null;
  } catch {
    return null;
  }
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
  const submitDeliverable = useSubmitVendorDeliverable(token);
  const declineRequest = useDeclineVendorRequest(token);
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [activeDeliverableId, setActiveDeliverableId] = useState<string | null>(
    null,
  );
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    title: "",
    proposedAmount: "",
    currency: "GBP",
    proposedScope: "",
    terms: "",
    declineComment: "",
  });
  const navigation: VendorNavigationItem[] = [
    { label: "Overview", href: "#overview", icon: "Home" },
  ];
  if (portal?.awardedServices.length) {
    navigation.push({
      label: "Awarded work",
      href: "#awarded-work-heading",
      icon: "Briefcase",
    });
  }
  navigation.push({
    label: "Quote requests",
    href: "#quote-requests-heading",
    icon: "ClipboardList",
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

  function sendDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDeliverableId) return;
    const link = evidenceUrl.trim();
    const note = handoverNote.trim();
    if (!link && !note) return;
    if (link && !safeEvidenceHref(link)) {
      setSubmissionError(
        "Use a web link that starts with http:// or https://.",
      );
      return;
    }
    setSubmissionError(null);
    submitDeliverable.mutate(
      {
        deliverableId: activeDeliverableId,
        evidenceUrl: link || null,
        note: note || null,
      },
      {
        onSuccess: () => {
          setActiveDeliverableId(null);
          setEvidenceUrl("");
          setHandoverNote("");
        },
      },
    );
  }

  return (
    <VendorWorkspaceShell
      title="Supplier workspace"
      eventName={portal?.eventName}
      supplierName={portal?.vendorName}
      navigation={navigation}
    >
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        {isLoading ? (
          <div className="space-y-4">
            <LoadingSkeleton className="h-8 w-2/3" />
            <LoadingSkeleton className="h-4 w-1/2" />
            <LoadingSkeleton className="h-40 rounded-xl" />
            <LoadingSkeleton className="h-40 rounded-xl" />
          </div>
        ) : null}

        {isError && !isLoading ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <Icon
              className="mx-auto mb-3 text-foreground-muted"
              name="AlertCircle"
              size={32}
            />
            <h1 className="font-sans text-lg font-semibold text-foreground">
              Portal not found
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              This vendor link may be invalid or has been revoked.
            </p>
          </div>
        ) : null}

        {!isLoading && !isError && portal ? (
          <div className="space-y-6">
            <section className="scroll-mt-24 pb-4" id="overview">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground-muted">
                    Your event
                  </p>
                  <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                    {portal.eventName}
                  </h1>
                  <p className="mt-2 text-sm text-foreground-muted">
                    Review requests, follow awarded work, and send what the
                    planning team needs.
                  </p>
                </div>
                {portal.eventDate ? (
                  <Tag className="text-xs" variant="outline">
                    Event date {formatDate(portal.eventDate)}
                  </Tag>
                ) : null}
              </div>
            </section>

            {portal.awardedServices.length > 0 ? (
              <section
                aria-labelledby="awarded-work-heading"
                className="scroll-mt-24 space-y-4"
              >
                <div>
                  <h2
                    id="awarded-work-heading"
                    className="scroll-mt-24 text-lg font-semibold text-foreground"
                  >
                    Work you’ve been awarded
                  </h2>
                  <p className="mt-1 text-sm text-foreground-muted">
                    Review what’s expected and send each item to the planner
                    when it’s ready.
                  </p>
                </div>

                {portal.awardedServices.map((service) => {
                  const nextWork = nextWorkMessage(service);
                  return (
                    <section
                      key={service.engagementId}
                      className="overflow-hidden rounded-lg border border-border bg-surface"
                    >
                      <div className="border-b border-border px-4 py-4 sm:px-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-sm text-foreground-muted">
                              {service.packageName}
                            </p>
                            <h3 className="mt-1 text-base font-semibold text-foreground">
                              {service.serviceName}
                            </h3>
                            {service.brief ? (
                              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
                                {service.brief}
                              </p>
                            ) : null}
                          </div>
                          <Tag variant="outline">
                            {serviceStatusLabel(service.status)}
                          </Tag>
                        </div>
                        {service.targetDeliveryDate ? (
                          <p className="mt-3 flex items-center gap-2 text-sm text-foreground-muted">
                            <Icon name="Calendar" size={16} />
                            Delivery date{" "}
                            {formatDate(service.targetDeliveryDate)}
                          </p>
                        ) : null}
                      </div>

                      <div className="border-b border-border bg-surface-subtle px-4 py-4 sm:px-5">
                        <p className="text-sm font-semibold text-foreground">
                          {nextWork.title}
                        </p>
                        <p className="mt-1 text-sm text-foreground-muted">
                          {nextWork.detail}
                        </p>
                      </div>

                      <div className="divide-y divide-border">
                        {service.deliverables.length === 0 ? (
                          <p className="px-4 py-4 text-sm text-foreground-muted sm:px-5">
                            Your planner has not listed any handover items for
                            this service yet.
                          </p>
                        ) : (
                          [...service.deliverables]
                            .sort((left, right) =>
                              (left.dueDate ?? "9999").localeCompare(
                                right.dueDate ?? "9999",
                              ),
                            )
                            .map((deliverable) => {
                              const isEditing =
                                activeDeliverableId ===
                                deliverable.deliverableId;
                              return (
                                <article
                                  key={deliverable.deliverableId}
                                  className="px-4 py-4 sm:px-5"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <h4 className="text-sm font-semibold text-foreground">
                                        {deliverable.name}
                                      </h4>
                                      {deliverable.description ? (
                                        <p className="mt-1 whitespace-pre-wrap text-sm text-foreground-muted">
                                          {deliverable.description}
                                        </p>
                                      ) : null}
                                      {deliverable.acceptanceCriteria ? (
                                        <div className="mt-3">
                                          <p className="text-sm font-medium text-foreground">
                                            What the planner needs
                                          </p>
                                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
                                            {deliverable.acceptanceCriteria}
                                          </p>
                                        </div>
                                      ) : null}
                                      {deliverable.dueDate ? (
                                        <p className="mt-2 text-sm text-foreground-muted">
                                          Due {formatDate(deliverable.dueDate)}
                                        </p>
                                      ) : null}
                                    </div>
                                    <Tag
                                      variant={
                                        deliverable.status === "ACCEPTED"
                                          ? "success"
                                          : deliverable.status ===
                                              "CHANGES_REQUIRED"
                                            ? "warning"
                                            : "outline"
                                      }
                                    >
                                      {deliverableStatusLabel(
                                        deliverable.status,
                                      )}
                                    </Tag>
                                  </div>

                                  {deliverable.status === "SUBMITTED" ? (
                                    <div className="mt-3 rounded-md bg-surface-subtle p-3 text-sm">
                                      <p className="font-medium text-foreground">
                                        Sent to the planner
                                      </p>
                                      {deliverable.submittedAt ? (
                                        <p className="mt-1 text-foreground-muted">
                                          Sent{" "}
                                          {formatDate(deliverable.submittedAt)}
                                        </p>
                                      ) : null}
                                      {deliverable.submissionNote ? (
                                        <p className="mt-2 whitespace-pre-wrap text-foreground-muted">
                                          {deliverable.submissionNote}
                                        </p>
                                      ) : null}
                                      {safeEvidenceHref(
                                        deliverable.submissionEvidenceUrl,
                                      ) ? (
                                        <a
                                          className="mt-2 inline-block break-all underline underline-offset-2"
                                          href={
                                            safeEvidenceHref(
                                              deliverable.submissionEvidenceUrl,
                                            ) ?? undefined
                                          }
                                          target="_blank"
                                          rel="noreferrer"
                                        >
                                          Open submitted evidence
                                        </a>
                                      ) : null}
                                    </div>
                                  ) : null}
                                  {deliverable.status === "CHANGES_REQUIRED" ? (
                                    <p className="mt-3 text-sm text-warning">
                                      The planner requested a change. Their
                                      instructions are not shown here yet;
                                      contact the planner before resubmitting.
                                    </p>
                                  ) : null}
                                  {deliverable.status === "ACCEPTED" ? (
                                    <p className="mt-3 flex items-center gap-2 text-sm text-success">
                                      <Icon name="TickCircle" size={16} />
                                      The planner accepted this handover.
                                    </p>
                                  ) : null}

                                  {canSubmitDeliverable(deliverable.status) ? (
                                    <div className="mt-3">
                                      {!isEditing ? (
                                        <Button
                                          type="button"
                                          onClick={() => {
                                            setActiveDeliverableId(
                                              deliverable.deliverableId,
                                            );
                                            setEvidenceUrl(
                                              deliverable.submissionEvidenceUrl ??
                                                "",
                                            );
                                            setHandoverNote(
                                              deliverable.submissionNote ?? "",
                                            );
                                            setSubmissionError(null);
                                          }}
                                        >
                                          {deliverable.status ===
                                          "CHANGES_REQUIRED"
                                            ? "Send updated work"
                                            : "Send for planner review"}
                                        </Button>
                                      ) : (
                                        <form
                                          className="space-y-3"
                                          onSubmit={sendDeliverable}
                                        >
                                          <p className="text-sm text-foreground-muted">
                                            Add a link to the work, a note, or
                                            both. At least one is required.
                                          </p>
                                          <FormControl>
                                            <FormControlLabel
                                              htmlFor={`handover-link-${deliverable.deliverableId}`}
                                            >
                                              Link to the work{" "}
                                              <span className="font-normal text-foreground-muted">
                                                (optional)
                                              </span>
                                            </FormControlLabel>
                                            <TextInput
                                              id={`handover-link-${deliverable.deliverableId}`}
                                              type="url"
                                              inputMode="url"
                                              placeholder="https://…"
                                              value={evidenceUrl}
                                              onChange={(event) =>
                                                setEvidenceUrl(
                                                  event.target.value,
                                                )
                                              }
                                              aria-invalid={Boolean(
                                                submissionError,
                                              )}
                                              aria-describedby={
                                                submissionError
                                                  ? `submission-error-${deliverable.deliverableId}`
                                                  : undefined
                                              }
                                            />
                                          </FormControl>
                                          <FormControl>
                                            <FormControlLabel
                                              htmlFor={`handover-note-${deliverable.deliverableId}`}
                                            >
                                              Note for the planner{" "}
                                              <span className="font-normal text-foreground-muted">
                                                (optional)
                                              </span>
                                            </FormControlLabel>
                                            <TextAreaInput
                                              id={`handover-note-${deliverable.deliverableId}`}
                                              className="min-h-24 resize-y"
                                              value={handoverNote}
                                              onChange={(event) =>
                                                setHandoverNote(
                                                  event.target.value,
                                                )
                                              }
                                              placeholder="What should the planner know about this handover?"
                                            />
                                          </FormControl>
                                          {submissionError ? (
                                            <p
                                              id={`submission-error-${deliverable.deliverableId}`}
                                              role="alert"
                                              className="text-sm text-danger"
                                            >
                                              {submissionError}
                                            </p>
                                          ) : null}
                                          {submitDeliverable.isError ? (
                                            <p
                                              role="alert"
                                              className="text-sm text-danger"
                                            >
                                              Could not confirm this handover.
                                              Checking its status… Your note and
                                              link are still here.
                                            </p>
                                          ) : null}
                                          <div className="flex flex-wrap gap-2">
                                            <Button
                                              type="submit"
                                              disabled={
                                                submitDeliverable.isPending ||
                                                (!evidenceUrl.trim() &&
                                                  !handoverNote.trim())
                                              }
                                            >
                                              {submitDeliverable.isPending
                                                ? "Sending…"
                                                : "Send to planner"}
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              disabled={
                                                submitDeliverable.isPending
                                              }
                                              onClick={() =>
                                                setActiveDeliverableId(null)
                                              }
                                            >
                                              Cancel
                                            </Button>
                                          </div>
                                        </form>
                                      )}
                                    </div>
                                  ) : null}
                                </article>
                              );
                            })
                        )}
                      </div>
                    </section>
                  );
                })}
              </section>
            ) : null}

            <section
              aria-labelledby="quote-requests-heading"
              className="scroll-mt-24 space-y-4"
            >
              <div>
                <h2
                  id="quote-requests-heading"
                  className="scroll-mt-24 text-lg font-semibold text-foreground"
                >
                  Quote requests
                </h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  Requests from the planning team and your responses.
                </p>
              </div>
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
                              <Tag className="text-xs" variant="secondary">
                                {request.serviceCategory}
                              </Tag>
                            </div>
                            {request.serviceDescription ? (
                              <p className="max-w-3xl text-sm leading-relaxed text-foreground-muted">
                                {request.serviceDescription}
                              </p>
                            ) : null}
                          </div>
                          <Tag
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
                          </Tag>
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
                              Request window until{" "}
                              {formatDate(request.expiresAt)}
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
                              <p
                                className={cn("mt-3 text-sm", statusCopy.tone)}
                              >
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
                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`vendor-quote-title-${request.invitationId}`}
                                  >
                                    Quote title
                                  </FormControlLabel>
                                  <TextInput
                                    id={`vendor-quote-title-${request.invitationId}`}
                                    placeholder="Quote title"
                                    value={quoteForm.title}
                                    onChange={(event) =>
                                      setQuoteForm((current) => ({
                                        ...current,
                                        title: event.target.value,
                                      }))
                                    }
                                  />
                                </FormControl>
                                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                                  <FormControl>
                                    <FormControlLabel
                                      htmlFor={`vendor-quote-amount-${request.invitationId}`}
                                    >
                                      Amount
                                    </FormControlLabel>
                                    <TextInput
                                      id={`vendor-quote-amount-${request.invitationId}`}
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
                                  </FormControl>
                                  <FormControl className="w-28">
                                    <FormControlLabel
                                      htmlFor={`vendor-quote-currency-${request.invitationId}`}
                                    >
                                      Currency
                                    </FormControlLabel>
                                    <TextInput
                                      id={`vendor-quote-currency-${request.invitationId}`}
                                      placeholder="Currency"
                                      value={quoteForm.currency}
                                      onChange={(event) =>
                                        setQuoteForm((current) => ({
                                          ...current,
                                          currency: event.target.value,
                                        }))
                                      }
                                    />
                                  </FormControl>
                                </div>
                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`vendor-quote-scope-${request.invitationId}`}
                                  >
                                    Scope of work
                                  </FormControlLabel>
                                  <TextAreaInput
                                    id={`vendor-quote-scope-${request.invitationId}`}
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
                                </FormControl>
                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`vendor-quote-terms-${request.invitationId}`}
                                  >
                                    Commercial terms and notes
                                  </FormControlLabel>
                                  <TextAreaInput
                                    id={`vendor-quote-terms-${request.invitationId}`}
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
                                </FormControl>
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

                                <FormControl>
                                  <FormControlLabel
                                    htmlFor={`vendor-decline-comment-${request.invitationId}`}
                                  >
                                    Optional decline note
                                  </FormControlLabel>
                                  <TextAreaInput
                                    id={`vendor-decline-comment-${request.invitationId}`}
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
                                </FormControl>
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
                                        onSuccess: () =>
                                          setActiveRequestId(null),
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
            </section>
          </div>
        ) : null}
      </div>
    </VendorWorkspaceShell>
  );
}
