"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { usePlanningDashboardSnapshotByEvent } from "../../../hooks/use-corporate-plan";
import { useServiceCoordination } from "../../../hooks/use-collaboration";
import { useInviteProviderMutation } from "../../../hooks/use-providers";
import {
  useAcceptProposal,
  useMarkProposalUnderReview,
  useRejectProposal,
} from "../../../hooks/use-proposals";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { ServicePicker } from "./service-picker";
import { ProposalCard } from "./proposal-card";
import { InviteVendorDialog } from "./create-proposal-dialog";

function formatDate(value: string | null): string | null {
  if (!value) return null;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function RfpBuilderView() {
  const params = useParams<{ readonly eventId?: string }>();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const initialServiceId = searchParams.get("serviceId");
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    initialServiceId,
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: snapshot, isLoading: snapshotLoading } =
    usePlanningDashboardSnapshotByEvent(eventId);
  const { data: workspace, isLoading: workspaceLoading } =
    useServiceCoordination(eventId, selectedServiceId ?? undefined);

  const markUnderReview = useMarkProposalUnderReview(eventId);
  const acceptProposal = useAcceptProposal(eventId);
  const rejectProposal = useRejectProposal(eventId);
  const inviteProvider = useInviteProviderMutation(
    eventId,
    selectedServiceId ?? undefined,
  );

  const services = snapshot?.serviceGraph.nodes ?? [];
  const selectedService =
    services.find((service) => service.id === selectedServiceId) ?? null;

  const isTransitioning =
    markUnderReview.isPending ||
    acceptProposal.isPending ||
    rejectProposal.isPending ||
    inviteProvider.isPending;

  return (
    <DesignShell active="workspace" useRail={false}>
      <section className="flex w-full flex-col">
        <div className="border-b border-rule px-4 pb-4 pt-6 sm:px-6 lg:px-8">
          {eventId ? (
            <Link
              className="mb-3 inline-flex items-center gap-1.5 text-xs text-ink-4 hover:text-ink"
              href={`/events/${eventId}/workspace`}
            >
              <Icon name="ChevronLeft" size={12} />
              Workspace
            </Link>
          ) : null}
          <h1 className="font-serif text-xl font-semibold text-ink">
            Vendor sourcing
          </h1>
          <p className="mt-1 text-sm text-ink-4">
            Invite vendors into the standalone vendor portal, track responses,
            and compare submitted quotes for each service.
          </p>
        </div>

        <div className="flex min-h-0 flex-1 divide-x divide-rule lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="overflow-y-auto lg:h-[calc(100vh-18rem)]">
            <div className="sticky top-0 z-10 border-b border-rule bg-paper px-3 py-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-ink-5">
                Services
              </span>
            </div>
            <ServicePicker
              isLoading={snapshotLoading}
              selectedId={selectedServiceId}
              services={services}
              onSelect={setSelectedServiceId}
            />
          </div>

          <div className="min-w-0 overflow-y-auto px-4 py-4 sm:px-6 lg:h-[calc(100vh-18rem)]">
            {!selectedServiceId || !selectedService ? (
              <div className="flex h-40 flex-col items-center justify-center gap-2 text-center">
                <Icon className="text-ink-5" name="ArrowLeft" size={20} />
                <p className="text-sm text-ink-4">
                  Select a service to manage vendor sourcing.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {selectedService.label}
                      </span>
                      <Badge className="text-xs" variant="secondary">
                        {selectedService.category}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-4">
                      Invite candidate vendors first. Quotes only appear after
                      vendors submit them through the vendor portal.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setDialogOpen(true)}
                  >
                    <Icon name="Send" size={12} className="mr-1.5" />
                    Invite vendor
                  </Button>
                </div>

                {workspaceLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-28 rounded-xl" />
                    <Skeleton className="h-28 rounded-xl" />
                  </div>
                ) : (
                  <>
                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-ink">
                          Outstanding invitations
                        </h2>
                        <span className="text-xs text-ink-5">
                          {workspace?.invitations.length ?? 0}
                        </span>
                      </div>
                      {!workspace || workspace.invitations.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-rule py-10 text-center">
                          <p className="text-sm text-ink-4">
                            No vendor invitations have been sent for this
                            service yet.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {workspace.invitations.map((invitation) => (
                            <div
                              key={invitation.id}
                              className="rounded-xl border border-rule bg-paper p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-medium text-ink">
                                    {invitation.providerName}
                                  </p>
                                  <p className="mt-1 text-xs text-ink-5">
                                    {invitation.phoneSnapshot}
                                  </p>
                                </div>
                                <Badge
                                  className="text-xs"
                                  variant={
                                    invitation.status === "PENDING"
                                      ? "warning"
                                      : invitation.status === "ACCEPTED"
                                        ? "success"
                                        : "outline"
                                  }
                                >
                                  {invitation.status === "PENDING"
                                    ? "Awaiting portal response"
                                    : invitation.status === "ACCEPTED"
                                      ? "Quote received"
                                      : invitation.status}
                                </Badge>
                              </div>
                              <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-5">
                                <span>
                                  Sent {formatDate(invitation.sentAt)}
                                </span>
                                {invitation.respondedAt ? (
                                  <span>
                                    Responded{" "}
                                    {formatDate(invitation.respondedAt)}
                                  </span>
                                ) : null}
                                <span>
                                  Expires {formatDate(invitation.expiresAt)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>

                    <section className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-ink">
                          Submitted quotes
                        </h2>
                        <span className="text-xs text-ink-5">
                          {workspace?.proposals.length ?? 0}
                        </span>
                      </div>
                      {!workspace || workspace.proposals.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-rule py-10 text-center">
                          <p className="text-sm text-ink-4">
                            No vendor quotes have been submitted yet.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {workspace.proposals.map((proposal) => (
                            <ProposalCard
                              key={proposal.id}
                              isPending={isTransitioning}
                              proposal={proposal}
                              providerName={proposal.providerName}
                              serviceId={selectedServiceId}
                              onAccept={(serviceId, proposalId, notes) =>
                                acceptProposal.mutate({
                                  serviceId,
                                  proposalId,
                                  payload: { notes },
                                })
                              }
                              onMarkUnderReview={(serviceId, proposalId) =>
                                markUnderReview.mutate({
                                  serviceId,
                                  proposalId,
                                })
                              }
                              onReject={(serviceId, proposalId, notes) =>
                                rejectProposal.mutate({
                                  serviceId,
                                  proposalId,
                                  payload: { notes },
                                })
                              }
                            />
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <InviteVendorDialog
          isPending={inviteProvider.isPending}
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onInvite={(provider) => {
            if (!selectedServiceId || !selectedService) return;
            inviteProvider.mutate(
              {
                serviceRequirementId: selectedServiceId,
                providerId: provider.id,
                providerName: provider.name,
                providerPhone: provider.contactPhone ?? "",
                serviceName: selectedService.label,
                eventName: "Event",
                eventDate: null,
              },
              {
                onSuccess: () => setDialogOpen(false),
              },
            );
          }}
        />
      </section>
    </DesignShell>
  );
}
