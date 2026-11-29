"use client";

import { Icon } from "@eventorch/icons";
import {
  ActionButton,
  ActionButton as Button,
} from "@eventorch/ui/components/action-button";
import {
  ExpandableSection,
  ExpandableSectionContent,
  ExpandableSectionTrigger,
} from "@eventorch/ui/components/expandable-section";
import {
  FormControl,
  FormControlLabel,
  TextAreaInput,
  TextInput,
} from "@eventorch/ui/components/form-controls";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";
import {
  ContentPanel,
  ContentPanelBody,
  ContentPanelHeader,
} from "@eventorch/ui/components/content-panel";
import {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
} from "@eventorch/ui/components/inline-notice";
import {
  SelectControl,
  SelectControlContent,
  SelectControlItem,
  SelectControlTrigger,
  SelectControlValue,
} from "@eventorch/ui/components/select-control";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  VendorWorkspaceShell,
  type VendorNavigationItem,
} from "../../vendor-workspace/components/vendor-workspace-shell";
import {
  useDeclineQuoteRequest,
  useQuoteRequest,
  useSubmitQuoteRequest,
} from "../hooks/use-quote-request";

function formatDate(value: string | null) {
  if (!value) return null;
  return formatViewerCalendarDate(value.slice(0, 10), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const COMMON_CURRENCIES = ["NGN", "USD", "GBP", "EUR", "GHS", "KES", "ZAR"];
const QUOTE_NAVIGATION: readonly VendorNavigationItem[] = [
  { label: "Overview", href: "#overview", icon: "Home" },
  {
    label: "Request brief",
    href: "#request-details-heading",
    icon: "ClipboardList",
  },
  { label: "Your response", href: "#quote-response", icon: "Send2" },
];

/** One supplier's mobile-ready response page for one event quote request. */
export function QuoteRequestPortal({ token }: { readonly token: string }) {
  const request = useQuoteRequest(token);
  const submitQuote = useSubmitQuoteRequest(token);
  const declineRequest = useDeclineQuoteRequest(token);
  const [amount, setAmount] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState("");
  const [otherCurrency, setOtherCurrency] = useState("");
  const [deliverySummary, setDeliverySummary] = useState("");
  const [terms, setTerms] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [accountAvailable, setAccountAvailable] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimPending, setClaimPending] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/supplier/session", { cache: "no-store" })
      .then((response) => setAccountAvailable(response.ok))
      .catch(() => setAccountAvailable(false));
  }, []);

  async function claimRequest() {
    setClaimPending(true);
    setClaimError(null);
    try {
      const response = await fetch("/api/supplier/requests/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Unable to add this request.");
      setClaimed(true);
    } catch (cause) {
      setClaimError(
        cause instanceof Error ? cause.message : "Unable to add this request.",
      );
    } finally {
      setClaimPending(false);
    }
  }
  const preferredCurrency =
    request.data?.preferredCurrency?.toUpperCase() ?? "";
  const currencyChoice = selectedCurrency || preferredCurrency;
  const currency = currencyChoice === "OTHER" ? otherCurrency : currencyChoice;
  const currencyOptions = Array.from(
    new Set([preferredCurrency, ...COMMON_CURRENCIES].filter(Boolean)),
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitQuote.mutate({
      amount: Number(amount),
      currency: currency.trim().toUpperCase(),
      deliverySummary: deliverySummary.trim(),
      terms: terms.trim() || undefined,
    });
  }

  return (
    <VendorWorkspaceShell
      title="Quote request"
      eventName={request.data?.eventName}
      supplierName={request.data?.supplierName}
      navigation={QUOTE_NAVIGATION}
    >
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        {request.isLoading ? (
          <div
            className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]"
            role="status"
            aria-label="Loading quote request"
          >
            <div className="space-y-5">
              <LoadingSkeleton className="h-10 w-3/4" />
              <LoadingSkeleton className="h-5 w-1/2" />
              <LoadingSkeleton className="h-56 rounded-lg" />
            </div>
            <LoadingSkeleton className="h-[460px] rounded-lg" />
          </div>
        ) : null}

        {request.isError ? (
          <div className="mx-auto max-w-2xl pt-8">
            <InlineNotice role="alert" tone="danger">
              <InlineNoticeTitle>
                We can’t open this quote request
              </InlineNoticeTitle>
              <InlineNoticeDescription>
                The link may have expired or been replaced. Reply to the email
                that brought you here and ask the planning team to send a new
                link.
              </InlineNoticeDescription>
            </InlineNotice>
          </div>
        ) : null}

        {request.data ? (
          <>
            <section className="mb-10 scroll-mt-24" id="overview">
              <p className="mb-3 flex items-center gap-2 text-sm text-foreground-muted">
                <Icon name="Briefcase" size={16} />
                Invitation for {request.data.supplierName}
              </p>
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h1 className="m-0 text-3xl font-semibold tracking-tight text-foreground">
                    {request.data.title.replace(/^RFP:\s*/i, "")} quote request
                  </h1>
                  <p className="mb-0 mt-3 text-base text-foreground">
                    {request.data.eventName}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    {claimed ? (
                      <Link
                        className="font-medium underline underline-offset-4"
                        href="/workspace"
                      >
                        View all your requests
                      </Link>
                    ) : accountAvailable ? (
                      <Button
                        disabled={claimPending}
                        size="sm"
                        type="button"
                        variant="outline"
                        onClick={claimRequest}
                      >
                        <Icon name="Briefcase" size={15} />
                        {claimPending
                          ? "Adding…"
                          : "Add to my supplier workspace"}
                      </Button>
                    ) : (
                      <>
                        <Link
                          className="font-medium underline underline-offset-4"
                          href={`/register?next=${encodeURIComponent(`/quote/${token}`)}`}
                        >
                          Register to manage all requests
                        </Link>
                        <Link
                          className="text-foreground-muted underline underline-offset-4"
                          href={`/login?next=${encodeURIComponent(`/quote/${token}`)}`}
                        >
                          Sign in
                        </Link>
                      </>
                    )}
                    {claimError ? (
                      <span role="alert" className="text-destructive">
                        {claimError}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex flex-col gap-2 text-sm text-foreground-muted sm:flex-row sm:flex-wrap sm:gap-x-6">
                    {formatDate(request.data.eventDate) ? (
                      <span className="inline-flex items-center gap-2">
                        <Icon name="Calendar" size={16} />
                        {formatDate(request.data.eventDate)}
                      </span>
                    ) : null}
                    {request.data.venueAddress ? (
                      <span className="inline-flex items-start gap-2">
                        <Icon
                          className="mt-0.5 shrink-0"
                          name="Location"
                          size={16}
                        />
                        {request.data.venueAddress}
                      </span>
                    ) : null}
                  </div>
                </div>
                {request.data.responseDeadline ? (
                  <div className="flex shrink-0 items-start gap-3 border-l-2 border-border-strong pl-4 sm:mt-1">
                    <Icon
                      className="mt-0.5 text-foreground-muted"
                      name="Calendar"
                      size={18}
                    />
                    <div>
                      <p className="m-0 text-sm text-foreground-muted">
                        Response due
                      </p>
                      <p className="m-0 mt-0.5 text-sm font-semibold text-foreground">
                        {formatDate(request.data.responseDeadline)}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,420px)] lg:gap-12">
              <section
                aria-labelledby="request-details-heading"
                className="min-w-0"
              >
                <div className="mb-7 flex items-center gap-2">
                  <Icon
                    className="text-foreground-muted"
                    name="ClipboardList"
                    size={18}
                  />
                  <h2
                    className="m-0 scroll-mt-24 text-lg font-semibold"
                    id="request-details-heading"
                  >
                    Request brief
                  </h2>
                </div>

                <div>
                  <h3 className="m-0 text-sm font-semibold">
                    What the planning team needs
                  </h3>
                  <p className="mb-0 mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground">
                    {request.data.scope}
                  </p>
                </div>

                <div className="mt-8">
                  <h3 className="m-0 text-sm font-semibold">
                    How your quote will be considered
                  </h3>
                  <p className="mb-0 mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground-muted">
                    {request.data.evaluationCriteria}
                  </p>
                </div>
              </section>

              <div className="min-w-0 scroll-mt-24" id="quote-response">
                {request.data.responseStatus === "RESPONDED" ? (
                  <InlineNotice role="status" tone="success">
                    <InlineNoticeTitle>Quote sent</InlineNoticeTitle>
                    <InlineNoticeDescription>
                      The planning team has received your response. You can
                      close this page.
                    </InlineNoticeDescription>
                  </InlineNotice>
                ) : request.data.responseStatus === "DECLINED" ? (
                  <InlineNotice role="status" tone="info">
                    <InlineNoticeTitle>Request declined</InlineNoticeTitle>
                    <InlineNoticeDescription>
                      The planning team has been told that you won’t be quoting
                      for this request.
                    </InlineNoticeDescription>
                  </InlineNotice>
                ) : request.data.canRespond ? (
                  <section aria-labelledby="send-quote-heading">
                    <ContentPanel className="gap-0 p-5 sm:p-6">
                      <ContentPanelHeader className="mb-6 p-0">
                        <h2
                          className="m-0 text-lg font-semibold tracking-tight"
                          id="send-quote-heading"
                        >
                          Send your quote
                        </h2>
                        <p className="mb-0 mt-2 text-sm leading-relaxed text-foreground-muted">
                          Share your price and what you can deliver. Your
                          response goes to this event’s planning team.
                        </p>
                      </ContentPanelHeader>

                      <ContentPanelBody className="px-0 py-0">
                        <form className="space-y-6" onSubmit={submit}>
                          <FormControl>
                            <FormControlLabel htmlFor="quote-amount">
                              Total quoted price
                            </FormControlLabel>
                            <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
                              <TextInput
                                autoComplete="off"
                                id="quote-amount"
                                inputMode="decimal"
                                min="0.01"
                                placeholder="0.00"
                                required
                                step="0.01"
                                type="number"
                                variant="surface"
                                value={amount}
                                onChange={(event) =>
                                  setAmount(event.target.value)
                                }
                              />
                              <SelectControl
                                required
                                value={currencyChoice || undefined}
                                onValueChange={setSelectedCurrency}
                              >
                                <SelectControlTrigger
                                  aria-label="Quote currency"
                                  className="w-full min-w-0"
                                  id="quote-currency"
                                  variant="surface"
                                >
                                  <SelectControlValue placeholder="Currency" />
                                </SelectControlTrigger>
                                <SelectControlContent>
                                  {currencyOptions.map((option) => (
                                    <SelectControlItem
                                      key={option}
                                      value={option}
                                    >
                                      {option}
                                    </SelectControlItem>
                                  ))}
                                  <SelectControlItem value="OTHER">
                                    Other currency…
                                  </SelectControlItem>
                                </SelectControlContent>
                              </SelectControl>
                            </div>
                            {currencyChoice === "OTHER" ? (
                              <FormControl>
                                <FormControlLabel htmlFor="quote-other-currency">
                                  Three-letter currency code
                                </FormControlLabel>
                                <TextInput
                                  autoCapitalize="characters"
                                  autoComplete="off"
                                  id="quote-other-currency"
                                  maxLength={3}
                                  minLength={3}
                                  placeholder="e.g. CAD"
                                  required
                                  value={otherCurrency}
                                  onChange={(event) =>
                                    setOtherCurrency(
                                      event.target.value
                                        .replace(/[^a-z]/gi, "")
                                        .slice(0, 3)
                                        .toUpperCase(),
                                    )
                                  }
                                />
                              </FormControl>
                            ) : null}
                          </FormControl>

                          <FormControl>
                            <FormControlLabel htmlFor="quote-delivery">
                              What is included?
                            </FormControlLabel>
                            <TextAreaInput
                              className="min-h-32 resize-y"
                              id="quote-delivery"
                              placeholder="Describe the service, quantities, and what your price covers."
                              required
                              value={deliverySummary}
                              onChange={(event) =>
                                setDeliverySummary(event.target.value)
                              }
                            />
                          </FormControl>

                          <ExpandableSection
                            open={showTerms}
                            onOpenChange={setShowTerms}
                          >
                            <ExpandableSectionTrigger asChild>
                              <Button
                                className="h-10 px-2 text-foreground"
                                type="button"
                                variant="ghost"
                              >
                                <Icon
                                  className={showTerms ? "rotate-180" : ""}
                                  name="ArrowDown2"
                                  size={16}
                                />
                                Add terms or exclusions
                                <span className="font-normal text-foreground-muted">
                                  (optional)
                                </span>
                              </Button>
                            </ExpandableSectionTrigger>
                            <ExpandableSectionContent className="mt-3">
                              <FormControl>
                                <FormControlLabel htmlFor="quote-terms">
                                  Anything the planner should know?
                                </FormControlLabel>
                                <TextAreaInput
                                  className="min-h-24 resize-y"
                                  id="quote-terms"
                                  placeholder="For example, exclusions, payment terms, or quote validity."
                                  value={terms}
                                  onChange={(event) =>
                                    setTerms(event.target.value)
                                  }
                                />
                              </FormControl>
                            </ExpandableSectionContent>
                          </ExpandableSection>

                          {submitQuote.isError ? (
                            <InlineNotice role="alert" tone="danger">
                              <InlineNoticeTitle>
                                Your quote wasn’t sent
                              </InlineNoticeTitle>
                              <InlineNoticeDescription>
                                {submitQuote.error.message ||
                                  "Check your connection and try again. Your entries are still here."}
                              </InlineNoticeDescription>
                            </InlineNotice>
                          ) : null}

                          {declineRequest.isError ? (
                            <InlineNotice role="alert" tone="danger">
                              <InlineNoticeTitle>
                                We couldn’t decline the request
                              </InlineNoticeTitle>
                              <InlineNoticeDescription>
                                {declineRequest.error.message ||
                                  "Try again. The request is still open."}
                              </InlineNoticeDescription>
                            </InlineNotice>
                          ) : null}

                          <ActionButton
                            className="h-11 w-full"
                            isDisabled={
                              submitQuote.isPending ||
                              declineRequest.isPending ||
                              confirmDecline
                            }
                            isLoading={submitQuote.isPending}
                            type="submit"
                          >
                            Send quote
                          </ActionButton>
                        </form>

                        <div className="mt-5">
                          {confirmDecline ? (
                            <div className="space-y-3">
                              <p className="m-0 text-sm text-foreground">
                                Declining will tell the planning team you won’t
                                be quoting for this request.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <ActionButton
                                  type="button"
                                  isDisabled={declineRequest.isPending}
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setConfirmDecline(false)}
                                >
                                  Keep request
                                </ActionButton>
                                <ActionButton
                                  type="button"
                                  isDisabled={declineRequest.isPending}
                                  isLoading={declineRequest.isPending}
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    declineRequest.mutate(undefined)
                                  }
                                >
                                  Confirm decline
                                </ActionButton>
                              </div>
                            </div>
                          ) : (
                            <ActionButton
                              type="button"
                              isDisabled={submitQuote.isPending}
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDecline(true)}
                            >
                              I won’t be quoting
                            </ActionButton>
                          )}
                        </div>
                      </ContentPanelBody>
                    </ContentPanel>
                  </section>
                ) : (
                  <InlineNotice role="status" tone="info">
                    <InlineNoticeTitle>
                      {request.data.responseDeadlineState ===
                      "EVENT_TIMEZONE_REQUIRED"
                        ? "Waiting for the event timezone"
                        : "This request is closed"}
                    </InlineNoticeTitle>
                    <InlineNoticeDescription>
                      {request.data.responseDeadlineState ===
                      "EVENT_TIMEZONE_REQUIRED"
                        ? "The planning team needs to set the event timezone before the system can confirm whether this deadline is still open. Contact your planner for an update."
                        : "The planning team is no longer accepting quotes for this request."}
                    </InlineNoticeDescription>
                  </InlineNotice>
                )}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </VendorWorkspaceShell>
  );
}
