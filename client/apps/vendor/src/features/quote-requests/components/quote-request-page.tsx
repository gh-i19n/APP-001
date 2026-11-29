"use client";
import { StateNotice } from "@eventorch/ui/components/state-notice";
import { useQuoteRequestWorkflow } from "../hooks/use-quote-request-workflow";

import { SupplierAccountShell } from "@/features/supplier-workspace/components/supplier-account-shell";
import { displayDate } from "@/shared/time/display-date";
import { Icon } from "@eventorch/icons";
import { ActionButton as Button } from "@eventorch/ui/components/action-button";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextInput } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

export default function SupplierRequestPage() {
  const { id } = useParams<{ id: string }>();
  const { request, pending, error, submit, decline } =
    useQuoteRequestWorkflow(id);
  const [confirmDecline, setConfirmDecline] = useState(false);

  return (
    <SupplierAccountShell title="Quote request">
      <Link
        className="mb-7 inline-flex items-center gap-2 text-sm text-foreground-muted hover:text-foreground"
        href="/workspace"
      >
        <Icon name="ArrowLeft" size={16} />
        All quote requests
      </Link>
      {request.isLoading ? <p role="status">Loading request…</p> : null}
      {request.isError ? (
        <StateNotice
          kind="error"
          title="This request is unavailable"
          actions={
            <Button variant="outline" onClick={() => request.refetch()}>
              Try again
            </Button>
          }
        >
          It may have been withdrawn or your account no longer has access.
        </StateNotice>
      ) : null}
      {request.data ? (
        <>
          <div className="mb-9">
            <p className="mb-2 flex items-center gap-2 text-sm text-foreground-muted">
              <Icon name="Calendar" size={16} />
              {request.data.eventName}
            </p>
            <h1 className="m-0 text-2xl font-semibold tracking-tight">
              {request.data.title.replace(/^RFP:\s*/i, "")} quote request
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground-muted">
              {request.data.eventDate ? (
                <span>Event {displayDate(request.data.eventDate)}</span>
              ) : null}
              {request.data.responseDeadline ? (
                <span>
                  Respond by {displayDate(request.data.responseDeadline)}
                </span>
              ) : null}
              {request.data.venueAddress ? (
                <span>{request.data.venueAddress}</span>
              ) : null}
            </div>
          </div>
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
            <section aria-labelledby="request-brief-heading">
              <h2
                className="m-0 flex items-center gap-2 text-lg font-semibold"
                id="request-brief-heading"
              >
                <Icon name="ClipboardList" size={18} />
                Request brief
              </h2>
              <h3 className="mb-2 mt-7 text-sm font-semibold">
                What the planning team needs
              </h3>
              <p className="m-0 whitespace-pre-wrap text-sm leading-6">
                {request.data.scope}
              </p>
              <h3 className="mb-2 mt-7 text-sm font-semibold">
                How your quote will be considered
              </h3>
              <p className="m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted">
                {request.data.evaluationCriteria}
              </p>
            </section>
            <section aria-labelledby="response-heading">
              {request.data.canRespond ? (
                <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
                  <h2
                    className="m-0 text-lg font-semibold"
                    id="response-heading"
                  >
                    Send your quote
                  </h2>
                  <p className="mb-6 mt-2 text-sm text-foreground-muted">
                    Share your price and what you can deliver for this request.
                  </p>
                  <form className="space-y-5" onSubmit={submit}>
                    <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                      <FormControl>
                        <FormControlLabel htmlFor="amount">
                          Total price
                        </FormControlLabel>
                        <TextInput
                          id="amount"
                          name="amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          inputMode="decimal"
                          required
                        />
                      </FormControl>
                      <FormControl>
                        <FormControlLabel htmlFor="currency">
                          Currency
                        </FormControlLabel>
                        <TextInput
                          id="currency"
                          name="currency"
                          defaultValue={request.data.preferredCurrency ?? "NGN"}
                          maxLength={3}
                          minLength={3}
                          required
                        />
                      </FormControl>
                    </div>
                    <FormControl>
                      <FormControlLabel htmlFor="deliverySummary">
                        What is included?
                      </FormControlLabel>
                      <TextAreaInput
                        id="deliverySummary"
                        name="deliverySummary"
                        rows={5}
                        required
                        placeholder="Describe the service, quantities and what your price covers"
                      />
                    </FormControl>
                    <FormControl>
                      <FormControlLabel htmlFor="terms">
                        Terms or exclusions (optional)
                      </FormControlLabel>
                      <TextAreaInput id="terms" name="terms" rows={3} />
                    </FormControl>
                    {error ? (
                      <p role="alert" className="text-sm text-destructive">
                        {error}
                      </p>
                    ) : null}
                    <Button className="w-full" disabled={pending} type="submit">
                      <Icon name="Send2" size={16} />
                      {pending ? "Sending…" : "Send quote"}
                    </Button>
                  </form>
                  <div className="mt-5">
                    {confirmDecline ? (
                      <div className="space-y-3">
                        <p className="m-0 text-sm">
                          Decline this quote request?
                        </p>
                        <div className="flex gap-2">
                          <Button
                            disabled={pending}
                            variant="outline"
                            onClick={decline}
                          >
                            Yes, decline
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => setConfirmDecline(false)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        onClick={() => setConfirmDecline(true)}
                      >
                        I won’t be quoting
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className="rounded-lg border border-border bg-surface p-5"
                  role="status"
                >
                  <h2
                    className="m-0 flex items-center gap-2 text-base font-semibold"
                    id="response-heading"
                  >
                    <Icon name="TickCircle" size={17} />
                    {request.data.responseDeadlineState ===
                    "EVENT_TIMEZONE_REQUIRED"
                      ? "Waiting for event timezone"
                      : request.data.responseStatus === "RESPONDED"
                        ? "Quote sent"
                        : request.data.responseStatus === "DECLINED"
                          ? "Request declined"
                          : "Responses closed"}
                  </h2>
                  <p className="mb-0 mt-2 text-sm text-foreground-muted">
                    {request.data.responseDeadlineState ===
                    "EVENT_TIMEZONE_REQUIRED"
                      ? "The planning team needs to set the event timezone before the system can confirm whether this deadline is still open."
                      : "Your request history remains available in the workspace."}
                  </p>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </SupplierAccountShell>
  );
}
