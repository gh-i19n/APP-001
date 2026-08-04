"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
} from "@eventorch/ui/components/empty";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import type { ServiceCoordinationWorkspaceDto } from "../../../types/collaboration";
import { ServiceVendorActivityPanel } from "./service-vendor-activity-panel";

interface ServiceVendorDeliveryPanelProps {
  readonly eventId: string;
  readonly workspace: ServiceCoordinationWorkspaceDto;
}

export function ServiceVendorDeliveryPanel({
  eventId,
  workspace,
}: ServiceVendorDeliveryPanelProps) {
  const latestAssignment = workspace.assignments[0] ?? null;
  const latestInvitation = workspace.invitations[0] ?? null;
  const latestProposals = workspace.proposals.slice(0, 3);
  const rfpHref = `/events/${eventId}/coordination/vendors?serviceId=${workspace.serviceId}`;

  return (
    <section className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Vendor delivery
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            Quotes, invitations, and award state
          </h2>
        </div>
        <MainButton href={rfpHref} type="button" variant="outline">
          <Icon name="ArrowRight" size={14} />
          Open RFP builder
        </MainButton>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <article className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-foreground-muted">
            Current award
          </p>
          {latestAssignment ? (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {latestAssignment.providerName}
                </p>
                <Badge variant={assignmentVariant(latestAssignment.status)}>
                  {formatLabel(latestAssignment.status)}
                </Badge>
              </div>
              <p className="text-xs text-foreground-muted">
                {latestAssignment.agreedCost != null
                  ? formatCurrency(
                      latestAssignment.agreedCost,
                      latestProposals.find(
                        (proposal) =>
                          proposal.providerId === latestAssignment.providerId,
                      )?.currency ?? "GBP",
                    )
                  : "No agreed cost yet"}
              </p>
              <p className="text-xs text-foreground-muted">
                {latestAssignment.startDate
                  ? `Starts ${formatDate(latestAssignment.startDate)}`
                  : "Start date not set"}
              </p>
            </div>
          ) : (
            <EmptyState copy="No vendor assignment has been recorded yet." />
          )}
        </article>

        <article className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-foreground-muted">
            Latest invitation
          </p>
          {latestInvitation ? (
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {latestInvitation.providerName}
                </p>
                <Badge variant={invitationVariant(latestInvitation.status)}>
                  {formatLabel(latestInvitation.status)}
                </Badge>
              </div>
              <p className="text-xs text-foreground-muted">
                Sent via {latestInvitation.channel.toLowerCase()} to{" "}
                {latestInvitation.phoneSnapshot}
              </p>
              <p className="text-xs text-foreground-muted">
                {latestInvitation.respondedAt
                  ? `Responded ${formatDateTime(latestInvitation.respondedAt)}`
                  : `Sent ${formatDateTime(latestInvitation.sentAt)}`}
              </p>
            </div>
          ) : (
            <EmptyState copy="No vendor invitation has been sent yet." />
          )}
        </article>

        <article className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-semibold text-foreground-muted">
            Recent quotes
          </p>
          {latestProposals.length > 0 ? (
            <div className="mt-3 space-y-3">
              {latestProposals.map((proposal) => (
                <div
                  className="rounded-md border border-border/80 bg-surface px-3 py-2"
                  key={proposal.id}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">
                      {proposal.providerName}
                    </p>
                    <Badge variant={proposalVariant(proposal.status)}>
                      {formatLabel(proposal.status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-foreground-muted">{proposal.title}</p>
                  <p className="mt-1 text-xs text-foreground-muted">
                    {proposal.proposedAmount != null
                      ? formatCurrency(
                          proposal.proposedAmount,
                          proposal.currency,
                        )
                      : "No amount submitted"}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState copy="No vendor quotes have been recorded yet." />
          )}
        </article>

        <ServiceVendorActivityPanel activity={workspace.vendorActivity} />
      </div>
    </section>
  );
}

/**
 * Compact empty state for the three sub-sections of this panel (assignment,
 * invitation, quotes).
 *
 * It composes the shared Empty primitive so the wording and muted styling stay
 * consistent with every other empty state in the app, but deliberately drops
 * the icon badge and large padding: these are small stacked cards inside one
 * dense panel, and three full-height Empty blocks would overwhelm it. This is
 * the primitive's compact configuration, not a competing implementation.
 */
function EmptyState({ copy }: { readonly copy: string }) {
  return (
    <Empty className="mt-3 p-0 md:p-0">
      <EmptyHeader className="gap-0">
        <EmptyDescription className="text-xs">{copy}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

function formatLabel(value: string): string {
  return value.replaceAll("_", " ").toLowerCase();
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    new Date(value),
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function proposalVariant(
  status: string,
): "outline" | "info" | "warning" | "success" | "danger" {
  if (status === "ACCEPTED") return "success";
  if (status === "REJECTED") return "danger";
  if (status === "UNDER_REVIEW") return "warning";
  if (status === "SUBMITTED") return "info";
  return "outline";
}

function invitationVariant(
  status: string,
): "outline" | "info" | "success" | "danger" {
  if (status === "ACCEPTED") return "success";
  if (status === "DECLINED" || status === "EXPIRED") return "danger";
  if (status === "PENDING") return "info";
  return "outline";
}

function assignmentVariant(
  status: string,
): "outline" | "info" | "warning" | "success" | "danger" {
  if (status === "COMPLETED" || status === "ACCEPTED" || status === "ACTIVE") {
    return "success";
  }
  if (status === "DECLINED" || status === "CANCELLED") return "danger";
  if (status === "PENDING_ACCEPTANCE") return "warning";
  if (status === "PROPOSED") return "info";
  return "outline";
}
