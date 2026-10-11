"use client";

import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { SupplierAccountShell } from "../../src/components/supplier-account-shell";
import { displayDate, supplierApi, type SupplierRequestSummary } from "../../src/lib/supplier-client";

function isOpen(request: SupplierRequestSummary) {
  const today = new Date();
  const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0")].join("-");
  return (request.status === "INVITED" || request.status === "DELIVERY_FAILED")
    && (!request.responseDeadline || request.responseDeadline.slice(0, 10) >= localDate);
}

function statusText(request: SupplierRequestSummary) {
  if (request.status === "INVITED" || request.status === "DELIVERY_FAILED") return isOpen(request) ? "Awaiting your quote" : "Response deadline passed";
  const status = request.status;
  if (status === "RESPONDED") return "Quote sent";
  if (status === "DECLINED") return "Declined";
  if (status === "REVOKED") return "Withdrawn";
  return status.toLowerCase().replaceAll("_", " ");
}

export default function SupplierWorkspacePage() {
  const requests = useQuery({ queryKey: ["supplier-requests"],
    queryFn: () => supplierApi<SupplierRequestSummary[]>("requests"), retry: false });
  const groups = new Map<string, SupplierRequestSummary[]>();
  for (const request of requests.data ?? []) {
    const existing = groups.get(request.eventId) ?? [];
    existing.push(request);
    groups.set(request.eventId, existing);
  }
  const waiting = requests.data?.filter(isOpen).length ?? 0;

  return <SupplierAccountShell title="Quote requests">
    <div className="mb-9">
      <p className="mb-2 flex items-center gap-2 text-sm text-foreground-muted">
        <Icon name="ClipboardList" size={17} />Supplier workspace
      </p>
      <h1 className="m-0 text-2xl font-semibold tracking-tight">Quote requests</h1>
      <p className="mb-0 mt-2 text-sm text-foreground-muted">
        {waiting > 0 ? `${waiting} ${waiting === 1 ? "request needs" : "requests need"} your response.`
          : "Your invitations across events appear here."}
      </p>
    </div>
    {requests.isLoading ? <p role="status">Loading requests…</p> : null}
    {requests.isError ? <div role="alert" className="rounded-lg border border-border p-5">
      <p className="m-0">Could not load your requests.</p>
      <Button className="mt-3" variant="outline" onClick={() => requests.refetch()}>Try again</Button>
    </div> : null}
    {requests.data?.length === 0 ? <section className="max-w-lg py-10">
      <Icon name="ClipboardList" size={24} />
      <h2 className="mt-4 text-lg font-semibold">No requests in your workspace yet</h2>
      <p className="text-sm text-foreground-muted">New invitations to your registered business will appear here. If you received a quote link earlier, open it and add it to this workspace.</p>
    </section> : null}
    {Array.from(groups, ([eventId, entries]) => <section className="mb-9" key={eventId}>
      <div className="mb-3 flex items-center gap-2">
        <Icon className="text-foreground-muted" name="Calendar" size={17} />
        <h2 className="m-0 text-lg font-semibold">{entries[0].eventName}</h2>
        {entries[0].eventDate ? <span className="text-sm text-foreground-muted">{displayDate(entries[0].eventDate)}</span> : null}
        <span className="text-sm text-foreground-muted">{entries.length} {entries.length === 1 ? "request" : "requests"}</span>
      </div>
      <div className="space-y-2">
        {entries.map((entry) => <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between" key={entry.id}>
          <div className="min-w-0">
            <h3 className="m-0 text-sm font-semibold">{entry.title.replace(/^RFP:\s*/i, "")}</h3>
            <p className="mb-0 mt-1 text-sm text-foreground-muted">
              {statusText(entry)} · {entry.responseDeadline ? `Due ${displayDate(entry.responseDeadline)}` : "No deadline set"}
            </p>
          </div>
          <Button asChild size="sm" variant={isOpen(entry) ? "default" : "outline"}>
            <Link href={`/workspace/requests/${entry.id}`}>
              {isOpen(entry) ? "Review request" : "View request"}
              <Icon name="ArrowRight" size={15} />
            </Link>
          </Button>
        </div>)}
      </div>
    </section>)}
  </SupplierAccountShell>;
}
