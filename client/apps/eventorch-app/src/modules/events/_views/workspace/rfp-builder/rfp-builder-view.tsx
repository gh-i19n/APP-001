"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@eventorch/ui/components/button";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useSession } from "@/lib/session";
import { usePlanningDashboardSnapshotByEvent } from "../../../hooks/use-corporate-plan";
import {
  useProposals,
  useCreateProposal,
  useSubmitProposal,
  useAcceptProposal,
  useRejectProposal,
  useWithdrawProposal,
} from "../../../hooks/use-proposals";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { ServicePicker } from "./service-picker";
import { ProposalCard } from "./proposal-card";
import { CreateProposalDialog } from "./create-proposal-dialog";

export function RfpBuilderView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  const { data: session } = useSession();
  const reviewerId = session?.user?.id ?? "unknown";

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(
    null,
  );
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: snapshot, isLoading: snapshotLoading } =
    usePlanningDashboardSnapshotByEvent(eventId);

  const services = snapshot?.serviceGraph.nodes ?? [];

  const { data: proposals, isLoading: proposalsLoading } = useProposals(
    eventId,
    selectedServiceId ?? undefined,
  );

  const createProposal = useCreateProposal(eventId);
  const submitProposal = useSubmitProposal(eventId);
  const acceptProposal = useAcceptProposal(eventId);
  const rejectProposal = useRejectProposal(eventId);
  const withdrawProposal = useWithdrawProposal(eventId);

  const isTransitioning =
    submitProposal.isPending ||
    acceptProposal.isPending ||
    rejectProposal.isPending ||
    withdrawProposal.isPending;

  return (
    <DesignShell active="workspace" useRail={false}>
      <section className="flex w-full flex-col">
        {/* Page header */}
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
            RFP Builder
          </h1>
          <p className="mt-1 text-sm text-ink-4">
            Manage proposals from providers for each service requirement.
          </p>
        </div>

        {/* Two-panel body */}
        <div className="flex min-h-0 flex-1 divide-x divide-rule lg:grid lg:grid-cols-[280px_minmax(0,1fr)]">
          {/* Left: service list */}
          <div className="overflow-y-auto lg:h-[calc(100vh-280px)]">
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

          {/* Right: proposals panel */}
          <div className="min-w-0 overflow-y-auto px-4 py-4 sm:px-6 lg:h-[calc(100vh-280px)]">
            {!selectedServiceId ? (
              <div className="flex h-40 flex-col items-center justify-center gap-2 text-center">
                <Icon className="text-ink-5" name="ArrowLeft" size={20} />
                <p className="text-sm text-ink-4">
                  Select a service to view its proposals.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">
                    {services.find((s) => s.id === selectedServiceId)?.label ??
                      "Service"}
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setDialogOpen(true)}
                  >
                    <Icon name="Plus" size={12} />
                    Add proposal
                  </Button>
                </div>

                {proposalsLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-28 rounded-xl" />
                    <Skeleton className="h-28 rounded-xl" />
                  </div>
                ) : !proposals || proposals.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-rule py-12 text-center">
                    <Icon className="text-ink-5" name="FileText" size={24} />
                    <p className="text-sm text-ink-4">
                      No proposals yet for this service.
                    </p>
                    <Button
                      size="sm"
                      variant="primaryOutline"
                      onClick={() => setDialogOpen(true)}
                    >
                      Add first proposal
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {proposals.map((proposal) => (
                      <ProposalCard
                        key={proposal.id}
                        isPending={isTransitioning}
                        proposal={proposal}
                        reviewerId={reviewerId}
                        serviceId={selectedServiceId}
                        onAccept={(svcId, propId) =>
                          acceptProposal.mutate({
                            serviceId: svcId,
                            proposalId: propId,
                            payload: { reviewerId },
                          })
                        }
                        onReject={(svcId, propId, notes) =>
                          rejectProposal.mutate({
                            serviceId: svcId,
                            proposalId: propId,
                            payload: { reviewerId, notes },
                          })
                        }
                        onSubmit={(svcId, propId) =>
                          submitProposal.mutate({
                            serviceId: svcId,
                            proposalId: propId,
                          })
                        }
                        onWithdraw={(svcId, propId) =>
                          withdrawProposal.mutate({
                            serviceId: svcId,
                            proposalId: propId,
                          })
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <CreateProposalDialog
          isPending={createProposal.isPending}
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onSubmit={(payload) => {
            if (!selectedServiceId) return;
            createProposal.mutate(
              { serviceId: selectedServiceId, payload },
              { onSuccess: () => setDialogOpen(false) },
            );
          }}
        />
      </section>
    </DesignShell>
  );
}
