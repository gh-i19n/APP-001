"use client";

import { Button } from "@eventorch/ui/components/button";
import { Input } from "@eventorch/ui/components/input";
import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { SupplierAccountShell } from "../../../../src/components/supplier-account-shell";
import { displayDate, supplierApi, type SupplierRequest } from "../../../../src/lib/supplier-client";

export default function SupplierRequestPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const request = useQuery({ queryKey: ["supplier-request", id],
    queryFn: () => supplierApi<SupplierRequest>(`requests/${id}`), retry: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDecline, setConfirmDecline] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setError(null);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await supplierApi<void>(`requests/${id}/proposal`, { method: "POST", body: JSON.stringify({
        amount: Number(values.amount), currency: values.currency,
        deliverySummary: values.deliverySummary, terms: values.terms || null,
      }) });
      await queryClient.invalidateQueries({ queryKey: ["supplier-request", id] });
      await queryClient.invalidateQueries({ queryKey: ["supplier-requests"] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send your quote.");
    } finally { setPending(false); }
  }

  async function decline() {
    setPending(true); setError(null);
    try {
      await supplierApi<void>(`requests/${id}/decline`, { method: "POST", body: "{}" });
      await queryClient.invalidateQueries({ queryKey: ["supplier-request", id] });
      await queryClient.invalidateQueries({ queryKey: ["supplier-requests"] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not decline this request.");
    } finally { setPending(false); }
  }

  return <SupplierAccountShell title="Quote request">
    <Link className="mb-7 inline-flex items-center gap-2 text-sm text-foreground-muted hover:text-foreground" href="/workspace">
      <Icon name="ArrowLeft" size={16} />All quote requests
    </Link>
    {request.isLoading ? <p role="status">Loading request…</p> : null}
    {request.isError ? <div role="alert" className="max-w-xl py-8">
      <h1 className="text-xl font-semibold">This request is unavailable</h1>
      <p className="text-sm text-foreground-muted">It may have been withdrawn or your account no longer has access.</p>
      <Button variant="outline" onClick={() => request.refetch()}>Try again</Button>
    </div> : null}
    {request.data ? <>
      <div className="mb-9">
        <p className="mb-2 flex items-center gap-2 text-sm text-foreground-muted"><Icon name="Calendar" size={16} />{request.data.eventName}</p>
        <h1 className="m-0 text-2xl font-semibold tracking-tight">{request.data.title.replace(/^RFP:\s*/i, "")} quote request</h1>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground-muted">
          {request.data.eventDate ? <span>Event {displayDate(request.data.eventDate)}</span> : null}
          {request.data.responseDeadline ? <span>Respond by {displayDate(request.data.responseDeadline)}</span> : null}
          {request.data.venueAddress ? <span>{request.data.venueAddress}</span> : null}
        </div>
      </div>
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <section aria-labelledby="request-brief-heading">
          <h2 className="m-0 flex items-center gap-2 text-lg font-semibold" id="request-brief-heading">
            <Icon name="ClipboardList" size={18} />Request brief
          </h2>
          <h3 className="mb-2 mt-7 text-sm font-semibold">What the planning team needs</h3>
          <p className="m-0 whitespace-pre-wrap text-sm leading-6">{request.data.scope}</p>
          <h3 className="mb-2 mt-7 text-sm font-semibold">How your quote will be considered</h3>
          <p className="m-0 whitespace-pre-wrap text-sm leading-6 text-foreground-muted">{request.data.evaluationCriteria}</p>
        </section>
        <section aria-labelledby="response-heading">
          {request.data.canRespond ? <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
            <h2 className="m-0 text-lg font-semibold" id="response-heading">Send your quote</h2>
            <p className="mb-6 mt-2 text-sm text-foreground-muted">Share your price and what you can deliver for this request.</p>
            <form className="space-y-5" onSubmit={submit}>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                <Field><FieldLabel htmlFor="amount">Total price</FieldLabel><Input id="amount" name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required /></Field>
                <Field><FieldLabel htmlFor="currency">Currency</FieldLabel><Input id="currency" name="currency" defaultValue={request.data.preferredCurrency ?? "NGN"} maxLength={3} minLength={3} required /></Field>
              </div>
              <Field><FieldLabel htmlFor="deliverySummary">What is included?</FieldLabel>
                <Textarea id="deliverySummary" name="deliverySummary" rows={5} required placeholder="Describe the service, quantities and what your price covers" /></Field>
              <Field><FieldLabel htmlFor="terms">Terms or exclusions (optional)</FieldLabel><Textarea id="terms" name="terms" rows={3} /></Field>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <Button className="w-full" disabled={pending} type="submit"><Icon name="Send2" size={16} />{pending ? "Sending…" : "Send quote"}</Button>
            </form>
            <div className="mt-5">
              {confirmDecline ? <div className="space-y-3">
                <p className="m-0 text-sm">Decline this quote request?</p>
                <div className="flex gap-2"><Button disabled={pending} variant="outline" onClick={decline}>Yes, decline</Button><Button variant="ghost" onClick={() => setConfirmDecline(false)}>Cancel</Button></div>
              </div> : <Button variant="ghost" onClick={() => setConfirmDecline(true)}>I won’t be quoting</Button>}
            </div>
          </div> : <div className="rounded-lg border border-border bg-surface p-5" role="status">
            <h2 className="m-0 flex items-center gap-2 text-base font-semibold" id="response-heading"><Icon name="TickCircle" size={17} />
              {request.data.responseDeadlineState === "EVENT_TIMEZONE_REQUIRED" ? "Waiting for event timezone" : request.data.responseStatus === "RESPONDED" ? "Quote sent" : request.data.responseStatus === "DECLINED" ? "Request declined" : "Responses closed"}</h2>
            <p className="mb-0 mt-2 text-sm text-foreground-muted">
              {request.data.responseDeadlineState === "EVENT_TIMEZONE_REQUIRED"
                ? "The planning team needs to set the event timezone before the system can confirm whether this deadline is still open."
                : "Your request history remains available in the workspace."}
            </p>
          </div>}
        </section>
      </div>
    </> : null}
  </SupplierAccountShell>;
}
