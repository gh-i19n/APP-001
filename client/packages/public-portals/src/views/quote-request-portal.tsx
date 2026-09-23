"use client";

import { Alert, AlertDescription, AlertTitle } from "@eventorch/ui/components/alert";
import { Badge } from "@eventorch/ui/components/badge";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Textarea } from "@eventorch/ui/components/textarea";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState, type FormEvent } from "react";
import {
  useDeclineQuoteRequest,
  useQuoteRequest,
  useSubmitQuoteRequest,
} from "../hooks/use-quote-request";

function formatDate(value: string | null) {
  if (!value) return null;
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Narrow, token-scoped entry for one supplier's quote request. */
export function QuoteRequestPortal({ token }: { readonly token: string }) {
  const request = useQuoteRequest(token);
  const submitQuote = useSubmitQuoteRequest(token);
  const declineRequest = useDeclineQuoteRequest(token);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [deliverySummary, setDeliverySummary] = useState("");
  const [terms, setTerms] = useState("");
  const [confirmDecline, setConfirmDecline] = useState(false);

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
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4 sm:px-6">
          <span className="font-semibold tracking-tight">Eventorch</span>
          <span className="ml-3 border-l border-border pl-3 text-sm text-foreground-muted">
            Supplier quote request
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
        {request.isLoading ? (
          <div className="space-y-4" role="status" aria-label="Loading quote request">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-28 rounded-lg" />
            <Skeleton className="h-44 rounded-lg" />
          </div>
        ) : null}

        {request.isError ? (
          <Alert>
            <Icon name="Warning2" size={16} />
            <AlertTitle>Quote request unavailable</AlertTitle>
            <AlertDescription>
              This link may have expired or been replaced. Contact the event planning team and ask them to resend the request.
            </AlertDescription>
          </Alert>
        ) : null}

        {request.data ? (
          <div className="space-y-5">
            <section className="border-b border-border pb-5">
              <p className="m-0 text-sm text-foreground-muted">For {request.data.supplierName}</p>
              <h1 className="m-0 mt-1 text-2xl font-semibold tracking-tight">
                {request.data.title}
              </h1>
              <p className="m-0 mt-2 text-sm text-foreground-muted">
                {request.data.eventName}
                {formatDate(request.data.eventDate)
                  ? ` · ${formatDate(request.data.eventDate)}`
                  : ""}
              </p>
              {request.data.venueAddress ? (
                <p className="m-0 mt-1 flex items-start gap-1.5 text-sm text-foreground-muted">
                  <Icon className="mt-0.5 shrink-0" name="Location" size={15} />
                  {request.data.venueAddress}
                </p>
              ) : null}
              {request.data.responseDeadline ? (
                <Badge className="mt-3" variant="outline">
                  Reply by {formatDate(request.data.responseDeadline)}
                </Badge>
              ) : null}
            </section>

            <section className="space-y-2">
              <h2 className="m-0 text-base font-semibold">Requested scope</h2>
              <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
                {request.data.scope}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="m-0 text-base font-semibold">How proposals will be reviewed</h2>
              <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">
                {request.data.evaluationCriteria}
              </p>
            </section>

            {request.data.responseStatus === "RESPONDED" ? (
              <Alert>
                <Icon name="TickCircle" size={16} />
                <AlertTitle>Quote submitted</AlertTitle>
                <AlertDescription>
                  Your response is with the planning team. You can close this page.
                </AlertDescription>
              </Alert>
            ) : request.data.responseStatus === "DECLINED" ? (
              <Alert>
                <Icon name="InfoCircle" size={16} />
                <AlertTitle>Request declined</AlertTitle>
                <AlertDescription>
                  The planning team has been notified that you will not be quoting for this request.
                </AlertDescription>
              </Alert>
            ) : request.data.canRespond ? (
              <section className="border-t border-border pt-5">
                <h2 className="m-0 text-lg font-semibold">Send your quote</h2>
                <p className="mb-4 mt-1 text-sm text-foreground-muted">
                  Enter your price and what it covers. Your quote goes only to the planning team for this request.
                </p>
                <form className="space-y-4" onSubmit={submit}>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="quote-currency">Currency</Label>
                      <Input
                        autoComplete="off"
                        id="quote-currency"
                        maxLength={3}
                        minLength={3}
                        placeholder="NGN"
                        required
                        value={currency}
                        onChange={(event) => setCurrency(event.target.value.replace(/[^a-z]/gi, "").slice(0, 3))}
                      />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label htmlFor="quote-amount">Total quote</Label>
                      <Input
                        id="quote-amount"
                        min="0.01"
                        required
                        step="0.01"
                        type="number"
                        value={amount}
                        onChange={(event) => setAmount(event.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="quote-delivery">What does this quote include?</Label>
                    <Textarea
                      id="quote-delivery"
                      required
                      rows={4}
                      value={deliverySummary}
                      onChange={(event) => setDeliverySummary(event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="quote-terms">Terms or exclusions <span className="font-normal text-foreground-muted">(optional)</span></Label>
                    <Textarea
                      id="quote-terms"
                      rows={3}
                      value={terms}
                      onChange={(event) => setTerms(event.target.value)}
                    />
                  </div>
                  {submitQuote.isError ? (
                    <Alert role="alert">
                      <Icon name="Warning2" size={16} />
                      <AlertDescription>
                        {submitQuote.error.message || "Your quote was not submitted. Check your connection and try again."}
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  <MainButton
                    className="w-full sm:w-auto"
                    isDisabled={submitQuote.isPending || declineRequest.isPending}
                    isLoading={submitQuote.isPending}
                    type="submit"
                  >
                    Submit quote
                  </MainButton>
                </form>
                <div className="mt-5 border-t border-border pt-4">
                  {confirmDecline ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="m-0 text-sm text-foreground-muted">Declining will notify the planning team.</p>
                      <div className="flex gap-2">
                        <MainButton
                          isDisabled={declineRequest.isPending}
                          size="sm"
                          variant="ghost"
                          onClick={() => setConfirmDecline(false)}
                        >
                          Keep request
                        </MainButton>
                        <MainButton
                          isDisabled={declineRequest.isPending}
                          isLoading={declineRequest.isPending}
                          size="sm"
                          variant="outline"
                          onClick={() => declineRequest.mutate(undefined)}
                        >
                          Confirm decline
                        </MainButton>
                      </div>
                    </div>
                  ) : (
                    <MainButton
                      isDisabled={submitQuote.isPending}
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmDecline(true)}
                    >
                      Decline request
                    </MainButton>
                  )}
                  {declineRequest.isError ? (
                    <p className="mb-0 mt-2 text-sm text-danger" role="alert">
                      {declineRequest.error.message || "Unable to decline. Try again."}
                    </p>
                  ) : null}
                </div>
              </section>
            ) : (
              <Alert>
                <Icon name="InfoCircle" size={16} />
                <AlertTitle>This request is closed</AlertTitle>
                <AlertDescription>
                  The planning team is no longer accepting quotes for this request.
                </AlertDescription>
              </Alert>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
