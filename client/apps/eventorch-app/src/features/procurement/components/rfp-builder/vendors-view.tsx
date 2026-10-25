"use client";

import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import {
  PROCUREMENT_STAGES,
  type ProcurementStageKey,
  RFP_STATUS_LABELS,
  procurementStage,
} from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { ShortlistRfpVendorDialog } from "@/features/procurement/components/rfp-builder/shortlist-rfp-vendor-dialog";
import {
  useProcurementWorkspace,
  useRemoveShortlistedRfpVendorMutation,
  useShortlistRfpVendorMutation,
} from "@/features/procurement/hooks/use-planning";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import type { ProcurementRfp } from "@eventorch/api/contracts/procurement";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/primitives/toggle-group";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

interface ProcurementNeed {
  readonly deliveryPackage: DeliveryPackage;
  readonly engagement: ServiceEngagement;
  readonly rfp: ProcurementRfp | null;
}

const STAGE_TONE: Record<ProcurementStageKey, string> = {
  TO_PREPARE: "text-foreground-muted",
  DRAFTING: "text-primary",
  IN_MARKET: "text-primary",
  EVALUATING: "text-warning",
  AWARDED: "text-success",
};

function ProcurementPosition({
  needs,
}: {
  readonly needs: readonly ProcurementNeed[];
}) {
  const count = (key: ProcurementStageKey) =>
    needs.filter((need) => procurementStage(need.rfp?.status) === key).length;
  const figures = [
    { label: "Service needs", value: needs.length },
    { label: "RFPs to prepare", value: count("TO_PREPARE") },
    { label: "Drafting", value: count("DRAFTING") },
    { label: "In market", value: count("IN_MARKET") },
    { label: "Evaluating", value: count("EVALUATING") },
    { label: "Awarded", value: count("AWARDED") },
  ];
  return (
    <section
      aria-label="Vendor procurement position"
      className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
    >
      {figures.map((figure) => (
        <div
          className="rounded-lg border border-border bg-surface p-4"
          key={figure.label}
        >
          <div className="flex items-center gap-2 text-foreground-muted">
            <Icon name="Briefcase" size={15} />
            <p className="m-0 text-xs">{figure.label}</p>
          </div>
          <p className="m-0 mt-3 text-lg font-semibold text-foreground">
            <NumericText>{String(figure.value)}</NumericText>
          </p>
        </div>
      ))}
    </section>
  );
}

function VendorPipelineRow({
  eventId,
  need,
  canManage,
  onDiscover,
}: {
  readonly eventId: string;
  readonly need: ProcurementNeed;
  readonly canManage: boolean;
  readonly onDiscover: () => void;
}) {
  const stage = procurementStage(need.rfp?.status);
  const candidates = need.rfp?.candidates ?? [];
  const proposals = need.rfp?.proposals ?? [];
  const serviceHref = `/events/${eventId}/coordination/services/${need.engagement.id}`;
  const stageLabel = need.rfp
    ? RFP_STATUS_LABELS[need.rfp.status]
    : "RFP not prepared";

  return (
    <div className="grid gap-4 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(13rem,1.4fr)_minmax(9rem,1fr)_minmax(8rem,.8fr)_minmax(10rem,1fr)_auto] lg:items-center">
      <div className="min-w-0">
        <p className="m-0 text-sm font-medium text-foreground">
          {need.engagement.name}
        </p>
        <p className="m-0 mt-1 truncate text-xs text-foreground-muted">
          {need.engagement.brief}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs text-foreground-muted lg:hidden">Package</p>
        <p className="m-0 mt-1 text-sm text-foreground lg:mt-0">
          {need.deliveryPackage.name}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs text-foreground-muted lg:hidden">Stage</p>
        <p className={cn("m-0 mt-1 text-sm lg:mt-0", STAGE_TONE[stage])}>
          {stageLabel}
        </p>
      </div>
      <div>
        <p className="m-0 text-xs text-foreground-muted lg:hidden">
          Supplier activity
        </p>
        <p className="m-0 mt-1 text-sm text-foreground lg:mt-0">
          {candidates.length === 0
            ? "No suppliers shortlisted"
            : `${candidates.length} shortlisted · ${proposals.length} proposal${proposals.length === 1 ? "" : "s"}`}
        </p>
      </div>
      <div className="flex justify-start lg:justify-end">
        {!need.rfp ? (
          <ActionButton
            type="button"
            href={serviceHref}
            size="sm"
            variant="outline"
          >
            Prepare RFP
          </ActionButton>
        ) : need.rfp.status === "DRAFT" && canManage ? (
          <ActionButton
            type="button"
            icon={<Icon name="SearchNormal" size={14} />}
            isLeftIconVisible
            onClick={onDiscover}
            size="sm"
            variant={candidates.length === 0 ? "primary" : "outline"}
          >
            {candidates.length === 0 ? "Find suppliers" : "Add suppliers"}
          </ActionButton>
        ) : (
          <ActionButton
            type="button"
            href={serviceHref}
            size="sm"
            variant="outline"
          >
            Open sourcing
          </ActionButton>
        )}
      </div>
    </div>
  );
}

/** Cross-service procurement register. Service definition remains in Services. */
export function VendorsView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const commercial = useCoordinationCommercialWorkspace(eventId);
  const procurement = useProcurementWorkspace(eventId);
  const authorization = useEventAuthorization(eventId);
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canManage = canEventAction(actor, "MANAGE_ASSIGNED_DELIVERY");
  const shortlistVendor = useShortlistRfpVendorMutation(eventId);
  const removeShortlistedVendor =
    useRemoveShortlistedRfpVendorMutation(eventId);
  const [stageFilter, setStageFilter] = useState<ProcurementStageKey | "ALL">(
    "ALL",
  );
  const [discoveryEngagementId, setDiscoveryEngagementId] = useState<
    string | null
  >(null);

  const needs = useMemo<ProcurementNeed[]>(() => {
    const rfpByEngagement = new Map(
      (procurement.data?.rfps ?? []).map((rfp) => [
        rfp.serviceEngagementId,
        rfp,
      ]),
    );
    return (commercial.data?.packages ?? [])
      .filter((item) => item.lifecycleStatus !== "CANCELLED")
      .flatMap((deliveryPackage) =>
        deliveryPackage.serviceEngagements
          .filter(
            (engagement) =>
              engagement.lifecycleStatus !== "CANCELLED" &&
              engagement.sourcingRoute === "RFP",
          )
          .map((engagement) => ({
            deliveryPackage,
            engagement,
            rfp: rfpByEngagement.get(engagement.id) ?? null,
          })),
      );
  }, [commercial.data?.packages, procurement.data?.rfps]);

  const presentStages = PROCUREMENT_STAGES.filter((stage) =>
    needs.some((need) => procurementStage(need.rfp?.status) === stage.key),
  );
  const visibleNeeds =
    stageFilter === "ALL"
      ? needs
      : needs.filter(
          (need) => procurementStage(need.rfp?.status) === stageFilter,
        );
  const discoveryNeed =
    needs.find((need) => need.engagement.id === discoveryEngagementId) ?? null;
  const discoveryRfp = discoveryNeed?.rfp ?? null;
  const loading = commercial.isLoading || procurement.isLoading;
  const isError = commercial.isError || procurement.isError;

  function retry() {
    void commercial.refetch();
    void procurement.refetch();
  }

  return (
    <DesignShell active="coordination">
      {() => (
        <PageContainer as="section" className="pb-12 pt-8 lg:pb-16">
          <PageHeader
            description="Track supplier discovery, RFPs, proposals, and awards across every external service. Define service scope in Services; manage the supplier decision here."
            eyebrow="Coordination · Vendors"
            title="Vendor procurement"
          />

          {isError ? (
            <InlineNotice
              className="mt-6"
              icon={<Icon name="Warning2" size={16} />}
              title="Vendor procurement could not be loaded"
              tone="danger"
            >
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
                <span>We could not retrieve the procurement register.</span>
                <ActionButton
                  type="button"
                  onClick={retry}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {loading ? (
            <div className="mt-7 space-y-4">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-72 w-full rounded-xl" />
            </div>
          ) : null}

          {!loading && !isError && needs.length === 0 ? (
            <EmptyState
              actions={
                eventId ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/coordination/master-plan`}
                  >
                    Go to Master Plan
                  </ActionButton>
                ) : undefined
              }
              className="mt-7 border border-border bg-surface"
              description="Vendor procurement starts when a delivery package has an external service need."
              icon={<Icon name="People" size={20} />}
              title="No services need suppliers yet"
            />
          ) : null}

          {!loading && !isError && needs.length > 0 ? (
            <>
              <ProcurementPosition needs={needs} />
              <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="m-0 text-lg font-semibold text-foreground">
                    Procurement register
                  </h2>
                  <p className="m-0 mt-1 text-sm text-foreground-muted">
                    Each row is one approved service need and its supplier
                    decision trail.
                  </p>
                </div>
                {presentStages.length > 1 ? (
                  <ToggleGroup
                    aria-label="Filter procurement by stage"
                    onValueChange={(value) =>
                      value &&
                      setStageFilter(value as ProcurementStageKey | "ALL")
                    }
                    size="sm"
                    type="single"
                    value={stageFilter}
                    variant="outline"
                  >
                    <ToggleGroupItem value="ALL">All</ToggleGroupItem>
                    {presentStages.map((stage) => (
                      <ToggleGroupItem key={stage.key} value={stage.key}>
                        {stage.label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                ) : null}
              </div>

              <section
                className="mt-5 overflow-hidden rounded-lg border border-border bg-surface"
                aria-label="Vendor procurement register"
              >
                <div className="hidden grid-cols-[minmax(13rem,1.4fr)_minmax(9rem,1fr)_minmax(8rem,.8fr)_minmax(10rem,1fr)_auto] gap-4 border-b border-border bg-surface-subtle px-5 py-3 text-xs font-medium text-foreground-muted lg:grid">
                  <span>Service need</span>
                  <span>Package</span>
                  <span>Stage</span>
                  <span>Supplier activity</span>
                  <span className="text-right">Next action</span>
                </div>
                <div className="divide-y divide-border">
                  {visibleNeeds.map((need) => (
                    <VendorPipelineRow
                      canManage={canManage}
                      eventId={eventId ?? ""}
                      key={need.engagement.id}
                      need={need}
                      onDiscover={() =>
                        setDiscoveryEngagementId(need.engagement.id)
                      }
                    />
                  ))}
                </div>
                {visibleNeeds.length === 0 ? (
                  <p className="m-0 px-5 py-8 text-center text-sm text-foreground-muted">
                    No service needs are at this stage.
                  </p>
                ) : null}
              </section>
            </>
          ) : null}

          {discoveryRfp ? (
            <ShortlistRfpVendorDialog
              open={discoveryEngagementId !== null}
              serviceName={discoveryNeed?.engagement.name ?? "Service"}
              shortlistedProviderIds={discoveryRfp.candidates.map(
                (candidate) => candidate.providerId,
              )}
              removableProviderIds={discoveryRfp.candidates
                .filter((candidate) => candidate.status === "SHORTLISTED")
                .map((candidate) => candidate.providerId)}
              onOpenChange={(next) => {
                if (!next) setDiscoveryEngagementId(null);
              }}
              onShortlist={(providerId) =>
                shortlistVendor.mutateAsync({
                  rfpId: discoveryRfp.id,
                  providerId,
                })
              }
              onRemove={async (providerId) => {
                const candidate = discoveryRfp.candidates.find(
                  (item) => item.providerId === providerId,
                );
                if (!candidate) {
                  throw new Error(
                    "This supplier is no longer on the shortlist.",
                  );
                }
                await removeShortlistedVendor.mutateAsync({
                  rfpId: discoveryRfp.id,
                  candidateId: candidate.id,
                });
              }}
            />
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  );
}
