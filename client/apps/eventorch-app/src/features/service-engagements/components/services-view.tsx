"use client";

import { useCoordinationCommercialWorkspace } from "@/features/delivery-packages/hooks/use-planning";
import { eventCoverageLabel } from "@/features/delivery-packages/utilities/package-schedule-phase";
import {
  DELIVERY_STRATEGY_LABELS,
  SERVICE_REGISTER_PHASES,
  serviceRegisterPhase,
  serviceStatusLabel,
  type ServiceRegisterPhase,
} from "@/features/delivery-packages/utilities/planner-language";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useEventAuthorization,
  useEventTeamMembers,
} from "@/features/event-workspace/hooks/use-planner-event";
import { useProcurementWorkspace } from "@/features/procurement/hooks/use-planning";
import { useSession } from "@/infrastructure/session/index";
import { canSourceService } from "@eventorch/api/access/event-authorization";
import type {
  DeliveryPackage,
  ServiceEngagement,
} from "@eventorch/api/contracts/coordination-commercial";
import type { ProcurementRfp } from "@eventorch/api/contracts/procurement";
import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { NumericText } from "@eventorch/ui/components/numeric-text";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn } from "@eventorch/ui/lib/utils";
import { formatViewerCalendarDate } from "@eventorch/ui/lib/utils/date-time";
import { Badge } from "@eventorch/ui/primitives/badge";
import { Input } from "@eventorch/ui/primitives/input";
import { Skeleton } from "@eventorch/ui/primitives/skeleton";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@eventorch/ui/primitives/toggle-group";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";

/** Formats a provider need with the event's own currency, no decimals. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

/** Turns an ISO date into a short, human month/day/year. Returns null if absent. */
function formatDate(iso: string | null): string | null {
  return formatViewerCalendarDate(iso, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const PHASE_BADGE_VARIANT: Record<
  ServiceRegisterPhase,
  "warning" | "primary" | "danger" | "success" | "secondary"
> = {
  NEEDS_SETUP: "warning",
  TO_SOURCE: "warning",
  IN_MARKET: "primary",
  AWAITING_APPROVAL: "warning",
  NEEDS_REVISION: "danger",
  NEEDS_AGREEMENT: "warning",
  SECURED: "primary",
  IN_DELIVERY: "primary",
  DELIVERED: "success",
  CANCELLED: "secondary",
};

const REGISTER_PHASE_LABELS: Record<ServiceRegisterPhase, string> = {
  NEEDS_SETUP: "Needs setup",
  TO_SOURCE: "Supplier needed",
  IN_MARKET: "Supplier review",
  AWAITING_APPROVAL: "Awaiting approval",
  NEEDS_REVISION: "Needs changes",
  NEEDS_AGREEMENT: "Agreement needed",
  SECURED: "Supplier confirmed",
  IN_DELIVERY: "In delivery",
  DELIVERED: "Ready to close",
  CANCELLED: "Cancelled",
};

/** One flattened provider need paired with the package that owns it. */
interface ServiceNeed {
  readonly engagement: ServiceEngagement;
  readonly deliveryPackage: DeliveryPackage;
  readonly rfp: ProcurementRfp | null;
}

/** Uses procurement's current RFP state when it is ahead of service lifecycle data. */
function getRegisterPhase(need: ServiceNeed): ServiceRegisterPhase {
  const { engagement, rfp } = need;
  const lifecyclePhase = serviceRegisterPhase(engagement);
  if (
    lifecyclePhase === "CANCELLED" ||
    lifecyclePhase === "NEEDS_SETUP" ||
    lifecyclePhase === "AWAITING_APPROVAL" ||
    lifecyclePhase === "NEEDS_REVISION" ||
    lifecyclePhase === "NEEDS_AGREEMENT" ||
    lifecyclePhase === "IN_DELIVERY" ||
    lifecyclePhase === "DELIVERED"
  ) {
    return lifecyclePhase;
  }
  if (
    engagement.sourcingRoute !== "RFP" ||
    !rfp ||
    rfp.status === "CANCELLED"
  ) {
    return lifecyclePhase;
  }
  switch (rfp.status) {
    case "DRAFT":
      return "TO_SOURCE";
    case "ISSUED":
    case "RESPONSES_RECEIVED":
    case "EVALUATION":
    case "RECOMMENDED":
      return "IN_MARKET";
    case "AWARDED":
    case "CLOSED":
      return "SECURED";
  }
}

function getRfpStatusLabel(rfp: ProcurementRfp): string {
  switch (rfp.status) {
    case "DRAFT":
      return "Supplier request in preparation";
    case "ISSUED":
      return rfp.responseDeadlineMissed
        ? "Response deadline passed"
        : "Invitations sent";
    case "RESPONSES_RECEIVED":
      return "Proposals received";
    case "EVALUATION":
      return "Proposals under review";
    case "RECOMMENDED":
      return "Award recommendation ready";
    case "AWARDED":
      return "Supplier selected";
    case "CLOSED":
      return "Procurement closed";
    case "CANCELLED":
      return "RFP cancelled";
  }
}

function getCoordinatorLabel(
  need: ServiceNeed,
  teamById: ReadonlyMap<string, string>,
  teamLoading: boolean,
  teamError: boolean,
): string {
  const packageMemberId = need.engagement.coordinatorPackageMemberId;
  if (!packageMemberId) return "Not assigned";
  const packageMember = need.deliveryPackage.packageTeam.find(
    (member) => member.id === packageMemberId,
  );
  if (packageMember) {
    const name = teamById.get(packageMember.teamMemberId);
    if (name) return name;
  }
  if (teamLoading) return "Loading assignment";
  return teamError ? "Name unavailable" : "Assigned";
}

function getRegisterStatusLabel(need: ServiceNeed): string {
  const { engagement } = need;
  const phase = getRegisterPhase(need);
  if (phase === "NEEDS_SETUP") {
    return !engagement.estimatedAmount || engagement.estimatedAmount <= 0
      ? "Estimate needed"
      : "Choose fulfilment route";
  }
  if (
    phase === "NEEDS_REVISION" ||
    phase === "NEEDS_AGREEMENT" ||
    phase === "AWAITING_APPROVAL"
  ) {
    return serviceStatusLabel(engagement);
  }
  if (
    engagement.sourcingRoute === "RFP" &&
    need.rfp &&
    need.rfp.status !== "CANCELLED" &&
    phase !== "IN_DELIVERY" &&
    phase !== "DELIVERED"
  ) {
    return getRfpStatusLabel(need.rfp);
  }
  if (phase === "IN_MARKET" && engagement.sourcingRoute === "RFP") {
    return "Supplier search in progress";
  }
  if (phase === "TO_SOURCE" && engagement.sourcingRoute === "DIRECT_BOOKING") {
    return "Booking proposal needed";
  }
  if (
    phase === "TO_SOURCE" &&
    engagement.sourcingRoute === "OTHER_ARRANGEMENT"
  ) {
    return "Arrangement confirmation needed";
  }
  if (phase === "SECURED") return "Provider secured";
  if (phase === "IN_DELIVERY") return "Provider work underway";
  if (phase === "DELIVERED") return serviceStatusLabel(engagement);
  return serviceStatusLabel(engagement);
}

function getRegisterActionLabel(
  need: ServiceNeed,
  canApprove: boolean,
): string {
  const { engagement } = need;
  const phase = getRegisterPhase(need);
  switch (phase) {
    case "NEEDS_SETUP":
      return !engagement.estimatedAmount || engagement.estimatedAmount <= 0
        ? "Review package"
        : "Choose route";
    case "TO_SOURCE":
      if (need.rfp?.status === "DRAFT") return "Continue request";
      if (engagement.sourcingRoute === "DIRECT_BOOKING")
        return "Submit booking";
      if (engagement.sourcingRoute === "OTHER_ARRANGEMENT")
        return "Confirm arrangement";
      return "Prepare supplier request";
    case "IN_MARKET":
      if (need.rfp?.status === "ISSUED") return "Review invitations";
      if (
        need.rfp?.status === "RESPONSES_RECEIVED" ||
        need.rfp?.status === "EVALUATION"
      ) {
        return "Review proposals";
      }
      if (need.rfp?.status === "RECOMMENDED")
        return "Review supplier recommendation";
      return "View supplier progress";
    case "AWAITING_APPROVAL":
      return canApprove ? "Review approval" : "View approval status";
    case "NEEDS_REVISION":
      return "Revise booking";
    case "NEEDS_AGREEMENT":
      return "Add agreement";
    case "SECURED":
      if (need.rfp?.status === "AWARDED") return "Review supplier award";
      return "View service";
    case "IN_DELIVERY":
      return "View delivery";
    case "DELIVERED":
      return engagement.lifecycleStatus === "DELIVERED"
        ? "Review completion"
        : "View service";
    case "CANCELLED":
      return "View history";
  }
}

interface SourcingPositionProps {
  readonly currency: string;
  readonly needs: readonly ServiceNeed[];
  readonly forecast: number | null | undefined;
}

/** Summarises sourcing work with the same metric-card pattern as Master Plan. */
function SourcingPosition({
  currency,
  forecast,
  needs,
}: SourcingPositionProps) {
  const estimatedTotal = needs.reduce(
    (sum, need) => sum + (need.engagement.estimatedAmount ?? 0),
    0,
  );
  const figures: readonly {
    readonly icon: AnyIconName;
    readonly label: string;
    readonly value: string;
    readonly tone?: string;
  }[] = [
    {
      icon: "Briefcase",
      label: "Provider services",
      value: String(needs.length),
    },
    {
      icon: "WalletMoney",
      label: "Service estimates",
      value: formatMoney(estimatedTotal, currency),
    },
    {
      icon: "TrendUp",
      label: "Event budget forecast",
      value:
        forecast == null ? "Not available" : formatMoney(forecast, currency),
    },
  ];

  return (
    <section
      aria-label="Sourcing position"
      className={cn(
        "mt-7 grid gap-4 sm:grid-cols-2 lg:max-w-4xl lg:grid-cols-3",
      )}
    >
      {figures.map((figure) => (
        <dl
          className={cn(
            "flex min-w-0 flex-col rounded-lg border border-border bg-surface p-5",
          )}
          key={figure.label}
        >
          <div className={cn("flex items-center gap-3")}>
            <span
              aria-hidden="true"
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-md bg-surface-subtle text-foreground-muted",
              )}
            >
              <Icon name={figure.icon} size={16} />
            </span>
            <dt className={cn("min-w-0 text-sm text-foreground-muted")}>
              {figure.label}
            </dt>
          </div>
          <dd
            className={cn(
              "mt-6 wrap-break-word text-base font-semibold tracking-tight text-foreground",
              figure.tone,
            )}
          >
            <NumericText>{figure.value}</NumericText>
          </dd>
        </dl>
      ))}
    </section>
  );
}

interface ServiceRowProps {
  readonly need: ServiceNeed;
  readonly currency: string;
  readonly sourceHref: string | null;
  readonly packageHref: string | null;
  readonly canApprove: boolean;
  readonly coordinatorLabel: string;
  readonly teamError: boolean;
}

/**
 * One provider need in the register: what it is, what it supports, what it is
 * estimated to cost, and where it sits in the sourcing funnel. The compact
 * per-row action opens that service or package's workspace — where its whole
 * life
 * (need → estimate → sourcing → award → delivery → acceptance) is worked in one
 * place. Services projects and hands off; it never mutates the model itself.
 */
function ServiceRow({
  need,
  currency,
  sourceHref,
  packageHref,
  canApprove,
  coordinatorLabel,
  teamError,
}: ServiceRowProps) {
  const { engagement } = need;
  const phase = getRegisterPhase(need);
  const target = formatDate(engagement.targetDeliveryDate);
  const uncosted =
    !engagement.estimatedAmount || engagement.estimatedAmount <= 0;

  return (
    <article
      className={cn(
        "grid grid-cols-1 gap-4 px-3 py-4",
        "md:grid-cols-[minmax(0,1fr)_11rem] md:gap-8",
      )}
    >
      <div className="min-w-0">
        <h3 className="m-0 text-sm font-semibold text-foreground">
          {engagement.name}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <Badge variant={PHASE_BADGE_VARIANT[phase]}>
            {getRegisterStatusLabel(need)}
          </Badge>
          <span className="text-foreground-muted">
            <NumericText>
              {target
                ? `Service ready by ${target}`
                : "Service readiness date not set"}
            </NumericText>
          </span>
          <span className="text-foreground-muted">
            Event coverage: {eventCoverageLabel(engagement.scheduleWindow)}
          </span>
        </div>
        <p
          className={cn(
            "m-0 mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-foreground-muted",
          )}
        >
          {engagement.brief}
        </p>
        <p className="m-0 mt-2 text-xs text-foreground-muted">
          Coordinator: {coordinatorLabel}
        </p>
      </div>

      <div
        className={cn(
          "flex items-end justify-between gap-4 md:flex-col md:items-end md:justify-between",
        )}
      >
        <div className={cn("md:text-right")}>
          <p className={cn("m-0 text-sm font-semibold")}>
            <NumericText>
              {uncosted
                ? "—"
                : formatMoney(engagement.estimatedAmount, currency)}
            </NumericText>
          </p>
          <p className={cn("m-0 text-xs")}>
            {uncosted ? "Needs estimate" : "estimated"}
          </p>
        </div>
        {sourceHref ? (
          <ActionButton
            type="button"
            href={
              phase === "NEEDS_SETUP" && uncosted && !need.rfp
                ? (packageHref ?? sourceHref)
                : sourceHref
            }
            size="sm"
            variant="primaryOutline"
          >
            {getRegisterActionLabel(need, canApprove)}
          </ActionButton>
        ) : (
          <span
            className="max-w-40 text-right text-xs text-foreground-muted"
            title={
              teamError
                ? "Coordinator details could not be loaded, so access could not be verified."
                : "You can view this service, but do not have access to continue it."
            }
          >
            {teamError ? "Access could not be verified" : "Read only"}
          </span>
        )}
      </div>
    </article>
  );
}

interface PackageGroupProps {
  readonly deliveryPackage: DeliveryPackage;
  readonly needs: readonly ServiceNeed[];
  readonly currency: string;
  readonly ownerName: string | null;
  readonly masterPlanHref: string | null;
  readonly workspaceHref: (need: ServiceNeed) => string | null;
  readonly packageHref: (need: ServiceNeed) => string | null;
  readonly canApprove: boolean;
  readonly teamById: ReadonlyMap<string, string>;
  readonly teamLoading: boolean;
  readonly teamError: boolean;
}

/**
 * All of one package's provider needs, under a single package header. Grouping
 * by the delivery package — the accountability boundary from ADR-020 — replaces
 * the old flat grid that repeated the same package name on every card, and lets
 * the planner read external work in terms of the outcome it belongs to.
 */
function PackageGroup({
  deliveryPackage,
  needs,
  currency,
  ownerName,
  masterPlanHref,
  workspaceHref,
  packageHref,
  canApprove,
  teamById,
  teamLoading,
  teamError,
}: PackageGroupProps) {
  const subtotal = needs.reduce(
    (sum, need) => sum + (need.engagement.estimatedAmount ?? 0),
    0,
  );

  return (
    <section
      aria-labelledby={`service-package-${deliveryPackage.id}`}
      className="mt-6 overflow-hidden rounded-lg border border-border bg-surface"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 bg-surface-subtle px-5 py-4">
        <h2
          className="m-0 min-w-0 text-base font-semibold tracking-tight text-foreground"
          id={`service-package-${deliveryPackage.id}`}
        >
          {masterPlanHref ? (
            <a
              className="text-inherit no-underline hover:text-primary"
              href={masterPlanHref}
            >
              {deliveryPackage.name}
            </a>
          ) : (
            deliveryPackage.name
          )}
        </h2>
        <p className="m-0 text-right text-base font-semibold tracking-tight text-foreground">
          <NumericText>{deliveryPackage.packageCode.toLowerCase()}</NumericText>
        </p>
        <p className="m-0 text-xs text-foreground-muted">
          {DELIVERY_STRATEGY_LABELS[deliveryPackage.deliveryStrategy]}
          {ownerName ? ` · Package lead: ${ownerName}` : ""}
        </p>
        <div className="min-w-0 text-right text-xs text-foreground-muted">
          <p className="m-0">
            <NumericText>
              {`${needs.length} service${needs.length === 1 ? "" : "s"} shown · ${formatMoney(subtotal, currency)} estimated`}
            </NumericText>
          </p>
          {deliveryPackage.commercialPosition ? (
            <p className="m-0 mt-1">
              <NumericText>
                {`${formatMoney(deliveryPackage.commercialPosition.forecast, currency)} package forecast · ${formatMoney(deliveryPackage.commercialPosition.funding, currency)} funded`}
              </NumericText>
            </p>
          ) : null}
        </div>
      </div>

      <div className="divide-y divide-border/50 p-2">
        {needs.map((need) => (
          <ServiceRow
            key={need.engagement.id}
            currency={currency}
            need={need}
            packageHref={packageHref(need)}
            sourceHref={workspaceHref(need)}
            canApprove={canApprove}
            coordinatorLabel={getCoordinatorLabel(
              need,
              teamById,
              teamLoading,
              teamError,
            )}
            teamError={teamError}
          />
        ))}
      </div>
    </section>
  );
}

/**
 * Coordination Services — the external-delivery register. It projects every
 * provider need across the event's delivery packages, shows how much each is
 * estimated to cost and where it sits in the sourcing funnel, and hands off to
 * Vendors to actually source it. Master Plan owns the package model and Vendors
 * runs procurement; this page reads and routes, it never mutates the service
 * model itself.
 */
export function ServicesView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId);
  const procurementQuery = useProcurementWorkspace(eventId);
  const teamQuery = useEventTeamMembers(eventId ?? "");
  const authorization = useEventAuthorization(eventId);
  const { data: session } = useSession();
  const actor = authorization.data
    ? {
        role: authorization.data.myEventRole,
        permissions: authorization.data.myPermissions,
        actions: authorization.data.myEventActions,
        packageActions: authorization.data.myPackageActions,
        serviceActions: authorization.data.myServiceActions,
      }
    : null;
  const canApprove = authorization.data?.myEventRole === "LEAD_PLANNER";
  const currentTeamMemberId =
    teamQuery.data?.find((member) => member.userId === session?.user.id)?.id ??
    null;

  const [phaseFilter, setPhaseFilter] = useState<ServiceRegisterPhase | "ALL">(
    "ALL",
  );
  const [search, setSearch] = useState("");

  const workspace = workspaceQuery.data;
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? "GBP";

  // Resolve a package's accountable owner name once, so each group can show who
  // is answerable for its external work without re-scanning the team list.
  const teamById = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of teamQuery.data ?? []) map.set(member.id, member.name);
    return map;
  }, [teamQuery.data]);

  // Active packages only (cancelled packages keep their history on Master Plan,
  // but their provider needs are not live sourcing work).
  const activePackages = useMemo(
    () =>
      (workspace?.packages ?? []).filter(
        (item) => item.lifecycleStatus !== "CANCELLED",
      ),
    [workspace?.packages],
  );

  // Every live provider need, paired with its package, excluding cancelled
  // engagements (noise in a sourcing register).
  const allNeeds = useMemo<ServiceNeed[]>(() => {
    const rfpByEngagement = new Map(
      (procurementQuery.isError ? [] : (procurementQuery.data?.rfps ?? [])).map(
        (rfp) => [rfp.serviceEngagementId, rfp],
      ),
    );
    return activePackages.flatMap((deliveryPackage) =>
      deliveryPackage.serviceEngagements
        .map((engagement) => ({
          engagement,
          deliveryPackage,
          rfp: rfpByEngagement.get(engagement.id) ?? null,
        }))
        .filter((need) => getRegisterPhase(need) !== "CANCELLED"),
    );
  }, [activePackages, procurementQuery.data?.rfps, procurementQuery.isError]);

  // Only offer filter options for phases that actually have work in them, so we
  // never render controls for an empty collection.
  const presentPhases = useMemo(
    () =>
      SERVICE_REGISTER_PHASES.filter((phase) =>
        allNeeds.some((need) => getRegisterPhase(need) === phase.key),
      ),
    [allNeeds],
  );

  const visibleNeeds =
    phaseFilter === "ALL"
      ? allNeeds
      : allNeeds.filter((need) => getRegisterPhase(need) === phaseFilter);

  const normalizedSearch = search.trim().toLocaleLowerCase();
  const searchedNeeds = visibleNeeds.filter((need) => {
    const { engagement, deliveryPackage } = need;
    const coordinator = getCoordinatorLabel(
      need,
      teamById,
      teamQuery.isLoading,
      teamQuery.isError,
    );
    return (
      !normalizedSearch ||
      [
        engagement.name,
        engagement.brief,
        deliveryPackage.name,
        deliveryPackage.packageCode,
        getRegisterStatusLabel(need),
        coordinator,
      ].some((value) => value.toLocaleLowerCase().includes(normalizedSearch))
    );
  });

  // Re-group the visible needs back under their package, preserving package
  // order as it appears in the workspace.
  const groups = useMemo(() => {
    const byPackage = new Map<string, ServiceNeed[]>();
    for (const need of searchedNeeds) {
      const bucket = byPackage.get(need.deliveryPackage.id) ?? [];
      bucket.push(need);
      byPackage.set(need.deliveryPackage.id, bucket);
    }
    return activePackages
      .filter((item) => byPackage.has(item.id))
      .map((item) => ({
        deliveryPackage: item,
        needs: byPackage.get(item.id) ?? [],
      }));
  }, [activePackages, searchedNeeds]);

  // A coordinator may open only the service assigned to them. A Package Lead
  // owns every provider service in their package; the Lead Planner owns all.
  const workspaceHref = (need: ServiceNeed): string | null =>
    eventId &&
    canSourceService(
      actor,
      need.deliveryPackage,
      need.engagement,
      currentTeamMemberId,
    )
      ? `/events/${eventId}/coordination/services/${need.engagement.id}`
      : null;

  const masterPlanHref = (packageId: string): string | null =>
    eventId
      ? `/events/${eventId}/coordination/master-plan?packageId=${packageId}`
      : null;

  const packageHref = (need: ServiceNeed): string | null =>
    eventId
      ? `/events/${eventId}/coordination/packages/${need.deliveryPackage.id}?tab=delivery&serviceId=${need.engagement.id}`
      : null;

  const serviceActionHref = (need: ServiceNeed): string | null => {
    const sourceHref = workspaceHref(need);
    if (!sourceHref) return null;
    const phase = getRegisterPhase(need);
    const uncosted =
      !need.engagement.estimatedAmount || need.engagement.estimatedAmount <= 0;
    return phase === "NEEDS_SETUP" && uncosted && !need.rfp
      ? (packageHref(need) ?? sourceHref)
      : sourceHref;
  };

  // Match the shortcut to the current status/search view, then choose the
  // visible service with the nearest target date.
  const firstNextStep = searchedNeeds
    .filter((need) => {
      const phase = getRegisterPhase(need);
      const needsAction =
        [
          "NEEDS_SETUP",
          "TO_SOURCE",
          "IN_MARKET",
          "AWAITING_APPROVAL",
          "NEEDS_REVISION",
          "NEEDS_AGREEMENT",
        ].includes(phase) ||
        (phase === "DELIVERED" &&
          need.engagement.lifecycleStatus === "DELIVERED");
      return needsAction && serviceActionHref(need) !== null;
    })
    .sort((left, right) => {
      const leftDate = left.engagement.targetDeliveryDate;
      const rightDate = right.engagement.targetDeliveryDate;
      if (!leftDate && !rightDate) return 0;
      if (!leftDate) return 1;
      if (!rightDate) return -1;
      return leftDate.localeCompare(rightDate);
    })[0];

  const registerLoading =
    workspaceQuery.isLoading || procurementQuery.isLoading;
  const registerError = workspaceQuery.isError;

  function retryRegister() {
    void workspaceQuery.refetch();
    void procurementQuery.refetch();
  }

  const hasNeeds = allNeeds.length > 0;
  const hasPackages = activePackages.length > 0;

  return (
    <DesignShell active="coordination">
      {() => (
        <PageContainer as="section" className={cn("pb-12 pt-8 lg:pb-16")}>
          <PageHeader
            actions={
              firstNextStep && !registerLoading && !registerError ? (
                <ActionButton
                  type="button"
                  href={serviceActionHref(firstNextStep) ?? undefined}
                  icon={<Icon name="Briefcase" size={14} />}
                  isLeftIconVisible
                  variant="primary"
                >
                  Review next service
                </ActionButton>
              ) : undefined
            }
            description="Track service needs here, manage supplier invitations and proposals in Vendors, and review the live event forecast in Budget."
            title="External services"
          />

          {registerError ? (
            <InlineNotice
              className={cn("mt-6")}
              icon={<Icon name="Warning2" size={16} />}
              title="Service progress could not be loaded"
              tone="danger"
            >
              <div
                className={cn(
                  "mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted",
                )}
              >
                <span>
                  We could not retrieve service and supplier progress for this
                  event.
                </span>
                <ActionButton
                  type="button"
                  onClick={retryRegister}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {!registerLoading && !registerError && procurementQuery.isError ? (
            <InlineNotice
              className={cn("mt-4")}
              icon={<Icon name="Warning2" size={16} />}
              title="Supplier progress could not be refreshed"
              tone="warning"
            >
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
                <span>
                  Service details are available, but RFP stages may be out of
                  date.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => void procurementQuery.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {teamQuery.isError ? (
            <InlineNotice
              className={cn("mt-4")}
              icon={<Icon name="Warning2" size={16} />}
              title="Coordinator names could not be loaded"
              tone="warning"
            >
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-foreground-muted">
                <span>
                  Service progress is still available. If you are the assigned
                  coordinator, retry to restore your access check.
                </span>
                <ActionButton
                  type="button"
                  onClick={() => void teamQuery.refetch()}
                  size="sm"
                  variant="outline"
                >
                  Try again
                </ActionButton>
              </div>
            </InlineNotice>
          ) : null}

          {/* Loading: a summary placeholder plus a couple of row skeletons, so
              the page has shape before the data lands rather than flashing blank. */}
          {registerLoading ? (
            <div className={cn("mt-7")}>
              <Skeleton className={cn("h-28 w-full rounded-xl")} />
              <div className={cn("mt-8 space-y-3")}>
                <Skeleton className={cn("h-5 w-56")} />
                <Skeleton className={cn("h-24 w-full rounded-xl")} />
              </div>
            </div>
          ) : null}

          {/* Missing prerequisite: no packages exist yet, so there is nothing to
              source. Route the planner back to where packages are created. */}
          {!registerLoading && !registerError && !hasPackages ? (
            <EmptyState
              className={cn("mt-6 bg-surface border border-border")}
              icon={<Icon name="Element3" size={20} />}
              title="No delivery packages yet"
              description="External services live inside delivery packages. Structure the plan on the Master Plan first, then any outside support becomes a service to source here."
              actions={
                eventId ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/coordination/master-plan`}
                    variant="primary"
                  >
                    Go to Master Plan
                  </ActionButton>
                ) : undefined
              }
            />
          ) : null}

          {/* True empty: packages exist but none needs an external provider —
              e.g. everything is delivered internally. Explain rather than nag. */}
          {!registerLoading && !registerError && hasPackages && !hasNeeds ? (
            <EmptyState
              className={cn("mt-6 bg-surface border border-border")}
              icon={<Icon name="Briefcase" size={20} />}
              title="No external services needed yet"
              description="None of the current delivery packages need outside support. Add a provider service to a package on the Master Plan when a need calls for one."
              actions={
                eventId ? (
                  <ActionButton
                    type="button"
                    href={`/events/${eventId}/coordination/master-plan`}
                    variant="outline"
                  >
                    Open Master Plan
                  </ActionButton>
                ) : undefined
              }
            />
          ) : null}

          {!registerLoading && !registerError && hasNeeds ? (
            <>
              <SourcingPosition
                currency={currency}
                forecast={workspace?.position?.forecast}
                needs={allNeeds}
              />

              <section aria-label="Find services" className={cn("mt-8")}>
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {presentPhases.length > 0 ? (
                    <div className="min-w-0 max-w-full overflow-x-auto pb-1">
                      <ToggleGroup
                        aria-label="Filter services by sourcing phase"
                        onValueChange={(next) => {
                          if (next)
                            setPhaseFilter(
                              next as ServiceRegisterPhase | "ALL",
                            );
                        }}
                        size="sm"
                        type="single"
                        value={phaseFilter}
                        variant="outline"
                      >
                        <ToggleGroupItem value="ALL">
                          All
                          <span className="ml-1 text-foreground-muted">
                            {allNeeds.length}
                          </span>
                        </ToggleGroupItem>
                        {presentPhases.map((phase) => (
                          <ToggleGroupItem key={phase.key} value={phase.key}>
                            {REGISTER_PHASE_LABELS[phase.key]}
                            <span className="ml-1 text-foreground-muted">
                              {
                                allNeeds.filter(
                                  (need) =>
                                    getRegisterPhase(need) === phase.key,
                                ).length
                              }
                            </span>
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    </div>
                  ) : null}
                  <div className="w-full shrink-0 sm:ml-auto sm:w-72 lg:w-80">
                    <label
                      className="sr-only"
                      htmlFor="service-register-search"
                    >
                      Search services
                    </label>
                    <Input
                      id="service-register-search"
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search services or packages"
                      type="search"
                      value={search}
                    />
                  </div>
                </div>
              </section>

              {/* Filtered-empty: a phase was chosen that has no services after
                  all (defensive — options are pre-filtered, but the state is
                  cheap and keeps the filter honest). */}
              {groups.length === 0 ? (
                <EmptyState
                  className={cn("mt-6 bg-surface border border-border")}
                  icon={<Icon name="SearchNormal" size={20} />}
                  title={
                    search
                      ? "No matching services"
                      : "No services in this status"
                  }
                  description={
                    search
                      ? "Try another service, package, or status search."
                      : "No provider needs are currently at this stage."
                  }
                  actions={
                    <ActionButton
                      type="button"
                      onClick={() => {
                        setPhaseFilter("ALL");
                        setSearch("");
                      }}
                      variant="outline"
                    >
                      Show all services
                    </ActionButton>
                  }
                />
              ) : (
                groups.map((group) => {
                  const owner = group.deliveryPackage.packageTeam.find(
                    (member) => member.role === "ACCOUNTABLE",
                  );
                  return (
                    <PackageGroup
                      key={group.deliveryPackage.id}
                      currency={currency}
                      deliveryPackage={group.deliveryPackage}
                      masterPlanHref={masterPlanHref(group.deliveryPackage.id)}
                      needs={group.needs}
                      ownerName={
                        owner
                          ? (teamById.get(owner.teamMemberId) ?? null)
                          : null
                      }
                      workspaceHref={workspaceHref}
                      packageHref={packageHref}
                      canApprove={canApprove}
                      teamById={teamById}
                      teamLoading={teamQuery.isLoading}
                      teamError={teamQuery.isError}
                    />
                  );
                })
              )}
            </>
          ) : null}
        </PageContainer>
      )}
    </DesignShell>
  );
}
