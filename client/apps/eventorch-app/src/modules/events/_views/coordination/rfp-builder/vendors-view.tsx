"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/components/badge";
import { MainButton } from "@eventorch/ui/lib/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  useAwardRfpProposalMutation,
  useCoordinationCommercialWorkspace,
  useCreateProcurementRfpMutation,
  useIssueProcurementRfpMutation,
  useProcurementWorkspace,
  useRecommendRfpProposalMutation,
  useRecordRfpProposalMutation,
  useShortlistRfpVendorMutation,
  useTransitionPackageEngagementMutation,
} from "../../../hooks/use-corporate-plan";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "../../../types/coordination-commercial";
import type { RfpCandidate } from "../../../types/procurement";
import { DesignShell } from "../../dashboards/shared/design-shell";
import { CreateRfpDialog } from "./create-rfp-dialog";
import { RecordRfpProposalDialog } from "./record-rfp-proposal-dialog";
import { ShortlistRfpVendorDialog } from "./shortlist-rfp-vendor-dialog";

interface ServiceNeed {
  readonly deliveryPackage: DeliveryPackage;
  readonly engagement: ServiceEngagement;
}

/** Translates RFP states into familiar procurement language. */
function rfpStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    DRAFT: "RFP being prepared",
    ISSUED: "Waiting for proposals",
    RESPONSES_RECEIVED: "Proposals received",
    EVALUATION: "Proposals under evaluation",
    RECOMMENDED: "Recommendation ready",
    AWARDED: "Vendor awarded",
    CLOSED: "Procurement complete",
    CANCELLED: "RFP cancelled",
  };
  return labels[status] ?? "Procurement status unavailable";
}

/** Flattens package service needs for the procurement selection rail. */
function packageServiceNeeds(
  packages: readonly DeliveryPackage[],
): readonly ServiceNeed[] {
  return packages.flatMap((deliveryPackage) =>
    deliveryPackage.serviceEngagements.map((engagement) => ({
      deliveryPackage,
      engagement,
    })),
  );
}

/** Runs the new package-centred RFP process without reading legacy services. */
export function VendorsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const commercial = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const createRfp = useCreateProcurementRfpMutation(eventId);
  const shortlistVendor = useShortlistRfpVendorMutation(eventId);
  const issueRfp = useIssueProcurementRfpMutation(eventId);
  const recordProposal = useRecordRfpProposalMutation(eventId);
  const recommendProposal = useRecommendRfpProposalMutation(eventId);
  const awardProposal = useAwardRfpProposalMutation(eventId);
  const transitionEngagement = useTransitionPackageEngagementMutation(eventId);
  const needs = packageServiceNeeds(commercial.data?.packages ?? []);
  const [selectedNeedId, setSelectedNeedId] = useState<string | null>(null);
  const [createRfpOpen, setCreateRfpOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);
  const [proposalCandidate, setProposalCandidate] =
    useState<RfpCandidate | null>(null);
  const selectedNeed =
    needs.find((item) => item.engagement.id === selectedNeedId) ?? needs[0] ?? null;
  const selectedRfp = procurement.data?.rfps.find(
    (item) => item.serviceEngagementId === selectedNeed?.engagement.id,
  );
  const candidateById = useMemo(
    () =>
      new Map(
        (selectedRfp?.candidates ?? []).map((candidate) => [
          candidate.id,
          candidate,
        ]),
      ),
    [selectedRfp?.candidates],
  );
  const loading = commercial.isLoading || procurement.isLoading;

  return (
    <DesignShell active="coordination">
      <section className="flex w-full flex-col">
        <div className="border-b border-border px-4 pb-4 pt-6 sm:px-6 lg:px-8">
          <h1 className="font-serif text-xl font-semibold text-foreground">
            Vendor sourcing
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            Prepare RFPs from package service needs, shortlist vendors, compare
            proposals, and record the award decision.
          </p>
        </div>

        <div className="flex min-h-0 flex-1 divide-x divide-rule lg:grid lg:grid-cols-4">
          <aside className="overflow-y-auto lg:col-span-1">
            <div className="sticky top-0 z-10 border-b border-border bg-surface px-3 py-2">
              <span className="text-xs font-semibold text-foreground-muted">
                Services requiring vendors
              </span>
            </div>
            {loading ? (
              <div className="space-y-2 p-2">
                <Skeleton className="h-16 rounded-lg" />
                <Skeleton className="h-16 rounded-lg" />
              </div>
            ) : needs.length === 0 ? (
              <p className="px-4 py-8 text-sm leading-relaxed text-foreground-muted">
                No package has an external service need yet. Define provider
                work in a delivery package before starting procurement.
              </p>
            ) : (
              <div className="space-y-1 p-1">
                {needs.map(({ deliveryPackage, engagement }) => {
                  const active =
                    engagement.id === selectedNeed?.engagement.id;
                  const rfp = procurement.data?.rfps.find(
                    (item) => item.serviceEngagementId === engagement.id,
                  );
                  return (
                    <MainButton
                      className={cn("h-auto w-full !flex-col !items-start !justify-start rounded-lg px-3 py-3 text-left shadow-none transition-colors", active
                          ? "bg-foreground text-surface hover:bg-foreground"
                          : "bg-transparent text-foreground hover:bg-surface")}
                      key={engagement.id}
                      variant="ghost"
                      onClick={() => setSelectedNeedId(engagement.id)}
                    >
                      <span className="block text-sm font-medium">
                        {engagement.name}
                      </span>
                      <span
                        className={cn("mt-1 block text-xs", active ? "text-surface/70" : "text-foreground-muted")}
                      >
                        {deliveryPackage.name} ·{" "}
                        {rfp ? rfpStatusLabel(rfp.status) : "No RFP prepared"}
                      </span>
                    </MainButton>
                  );
                })}
              </div>
            )}
          </aside>

          <main className="min-w-0 overflow-y-auto px-4 py-5 sm:px-6 lg:col-span-3">
            {!selectedNeed ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Icon name="FileText" size={20} />
                  </EmptyMedia>
                  <EmptyTitle>No service selected</EmptyTitle>
                  <EmptyDescription>
                    Choose a package service need to prepare its RFP.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : !selectedRfp ? (
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-primary">
                  {selectedNeed.deliveryPackage.name}
                </p>
                <h2 className="mt-1 text-2xl font-semibold text-foreground">
                  {selectedNeed.engagement.name}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                  {selectedNeed.engagement.brief}
                </p>
                <div className="mt-6 rounded-lg border border-border bg-surface p-4">
                  <h3 className="text-sm font-semibold text-foreground">
                    Start with the service brief
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-foreground-muted">
                    Prepare the requested scope, proposal deadline, and
                    evaluation criteria. Vendors are shortlisted only after the
                    RFP has been reviewed.
                  </p>
                  <MainButton
                    className="mt-4"
                    onClick={() => setCreateRfpOpen(true)}
                  >
                    Prepare RFP
                  </MainButton>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <Badge variant="outline">
                      {rfpStatusLabel(selectedRfp.status)}
                    </Badge>
                    <h2 className="mt-2 text-2xl font-semibold text-foreground">
                      {selectedRfp.title}
                    </h2>
                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground-muted">
                      {selectedRfp.scope}
                    </p>
                  </div>
                  {selectedRfp.status === "DRAFT" ? (
                    <div className="flex gap-2">
                      <MainButton
                        variant="outline"
                        onClick={() => setShortlistOpen(true)}
                      >
                        Shortlist vendors
                      </MainButton>
                      <MainButton
                        isDisabled={
                          issueRfp.isPending ||
                          selectedRfp.candidates.length === 0
                        }
                        isLoading={issueRfp.isPending}
                        onClick={() => issueRfp.mutate(selectedRfp.id)}
                      >
                        Issue RFP
                      </MainButton>
                    </div>
                  ) : selectedRfp.status === "AWARDED" &&
                    selectedNeed.engagement.lifecycleStatus === "AWARDED" ? (
                    <MainButton
                      isDisabled={transitionEngagement.isPending}
                      isLoading={transitionEngagement.isPending}
                      onClick={() =>
                        transitionEngagement.mutate({
                          packageId: selectedNeed.deliveryPackage.id,
                          engagementId: selectedNeed.engagement.id,
                          status: "CONTRACTED",
                        })
                      }
                    >
                      Confirm contract signed
                    </MainButton>
                  ) : null}
                </div>

                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">
                      Vendor shortlist
                    </h3>
                    <span className="text-xs text-foreground-muted">
                      {selectedRfp.candidates.length}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {selectedRfp.candidates.map((candidate) => (
                      <div
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-4 py-3"
                        key={candidate.id}
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {candidate.providerName}
                          </p>
                          <p className="mt-1 text-xs text-foreground-muted">
                            {candidate.status === "SHORTLISTED"
                              ? "Ready to receive the RFP"
                              : candidate.status === "INVITED"
                                ? "RFP issued, waiting for response"
                                : candidate.status === "RESPONDED"
                                  ? "Proposal received"
                                  : "Declined to participate"}
                          </p>
                        </div>
                        {candidate.status === "INVITED" ? (
                          <MainButton
                            size="sm"
                            variant="outline"
                            onClick={() => setProposalCandidate(candidate)}
                          >
                            Record proposal
                          </MainButton>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">
                      Proposal comparison
                    </h3>
                    <span className="text-xs text-foreground-muted">
                      {selectedRfp.proposals.length}
                    </span>
                  </div>
                  <div className="mt-3 space-y-3">
                    {selectedRfp.proposals.map((proposal) => {
                      const vendor = candidateById.get(proposal.candidateId);
                      return (
                        <div
                          className="rounded-lg border border-border p-4"
                          key={proposal.id}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-foreground">
                                {vendor?.providerName ?? "Vendor proposal"}
                              </p>
                              <p className="mt-1 text-lg font-semibold text-foreground">
                                {proposal.currency}{" "}
                                {proposal.proposedAmount.toLocaleString()}
                              </p>
                            </div>
                            <Badge variant="outline">
                              {proposal.status === "RECEIVED"
                                ? "Ready for evaluation"
                                : proposal.status === "RECOMMENDED"
                                  ? "Recommended"
                                  : proposal.status === "AWARDED"
                                    ? "Vendor selected"
                                    : proposal.status === "UNDER_REVIEW"
                                      ? "Under review"
                                      : "Not selected"}
                            </Badge>
                          </div>
                          <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                            {proposal.deliverySummary}
                          </p>
                          <div className="mt-4 flex justify-end gap-2">
                            {proposal.status !== "RECOMMENDED" &&
                            proposal.status !== "AWARDED" ? (
                              <MainButton
                                isDisabled={recommendProposal.isPending}
                                isLoading={recommendProposal.isPending}
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  recommendProposal.mutate({
                                    rfpId: selectedRfp.id,
                                    proposalId: proposal.id,
                                  })
                                }
                              >
                                Recommend vendor
                              </MainButton>
                            ) : null}
                            {proposal.status === "RECOMMENDED" ? (
                              <MainButton
                                isDisabled={awardProposal.isPending}
                                isLoading={awardProposal.isPending}
                                size="sm"
                                onClick={() =>
                                  awardProposal.mutate({
                                    rfpId: selectedRfp.id,
                                    proposalId: proposal.id,
                                  })
                                }
                              >
                                Award vendor
                              </MainButton>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </main>
        </div>

        {selectedNeed ? (
          <CreateRfpDialog
            isPending={createRfp.isPending}
            open={createRfpOpen}
            serviceBrief={selectedNeed.engagement.brief}
            serviceName={selectedNeed.engagement.name}
            onOpenChange={setCreateRfpOpen}
            onSubmit={(input) =>
              createRfp.mutate(
                {
                  packageId: selectedNeed.deliveryPackage.id,
                  engagementId: selectedNeed.engagement.id,
                  ...input,
                },
                { onSuccess: () => setCreateRfpOpen(false) },
              )
            }
          />
        ) : null}

        {selectedRfp ? (
          <ShortlistRfpVendorDialog
            isPending={shortlistVendor.isPending}
            open={shortlistOpen}
            shortlistedProviderIds={selectedRfp.candidates.map(
              (candidate) => candidate.providerId,
            )}
            onOpenChange={setShortlistOpen}
            onShortlist={(providerId) =>
              shortlistVendor.mutate({
                rfpId: selectedRfp.id,
                providerId,
              })
            }
          />
        ) : null}

        {selectedRfp && proposalCandidate ? (
          <RecordRfpProposalDialog
            isPending={recordProposal.isPending}
            open
            vendorName={proposalCandidate.providerName}
            onOpenChange={(next) => {
              if (!next) setProposalCandidate(null);
            }}
            onSubmit={(input) =>
              recordProposal.mutate(
                {
                  rfpId: selectedRfp.id,
                  candidateId: proposalCandidate.id,
                  ...input,
                },
                { onSuccess: () => setProposalCandidate(null) },
              )
            }
          />
        ) : null}
      </section>
    </DesignShell>
  );
}
