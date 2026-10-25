"use client";

import { usePlannerEventBlueprint } from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import type {
  EventorchCapability,
  EventorchData,
  EventorchDependencyEdge,
  EventorchDependencyNode,
  EventorchDoDItem,
  EventorchRisk,
  EventorchService,
  EventorchTone,
} from "@/features/event-workspace/types/design-types";
import {
  initialsFromName,
  normaliseRiskLevel,
} from "@/features/event-workspace/utilities/design-utils";
import { humanize } from "@/features/event-workspace/utilities/humanize";
import { buildSchedule } from "@/features/service-engagements/utilities/scheduling-engine";
import type {
  PlanningDashboardSnapshot,
  PlanningServiceNode,
} from "@eventorch/api/contracts/corporate-planning";
import type { EventBlueprint } from "@eventorch/api/contracts/orchestration";
import { eventTypeOptions } from "@eventorch/api/contracts/orchestration";
import type { DateTimeContext } from "@eventorch/ui/lib/utils/date-time";
import {
  calendarDaysUntilViewerDate,
  formatViewerCalendarDate,
  isCalendarDateBeforeViewerToday,
} from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { useParams } from "next/navigation";
import { useMemo } from "react";

function generateServiceCode(name: string, id: string): string {
  const alpha = name.toUpperCase().replace(/[^A-Z]/g, "");
  const prefix =
    alpha.length === 0
      ? "SRVC"
      : alpha.length >= 4
        ? alpha.slice(0, 4)
        : (alpha + "XXXX").slice(0, 4);
  const idHex = id.replace(/-/g, "").toUpperCase();
  return `${prefix}-${idHex.slice(0, 4)}`;
}

const streamTones = [
  "green",
  "brass",
  "blue",
  "copper",
  "risk",
  "ink",
] as const;
const nodePositions: ReadonlyArray<{
  readonly left: string;
  readonly top: string;
}> = [
  { left: "24%", top: "22%" },
  { left: "64%", top: "22%" },
  { left: "24%", top: "76%" },
  { left: "64%", top: "76%" },
  { left: "14%", top: "12%" },
  { left: "50%", top: "8%" },
  { left: "74%", top: "16%" },
  { left: "88%", top: "34%" },
  { left: "14%", top: "88%" },
  { left: "50%", top: "92%" },
  { left: "88%", top: "66%" },
] as const;
const edgePaths = [
  "M 500 320 Q 400 240 260 140",
  "M 500 320 Q 570 230 660 140",
  "M 500 320 Q 400 420 260 490",
  "M 500 320 Q 570 420 660 490",
  "M 260 140 Q 200 100 150 75",
  "M 660 140 Q 600 70 500 52",
  "M 660 140 Q 705 100 760 92",
  "M 150 75 Q 560 140 900 220",
  "M 260 490 Q 200 560 150 590",
  "M 660 490 Q 585 585 500 608",
  "M 900 220 Q 950 270 930 320",
  "M 150 590 Q 640 650 930 320",
] as const;

function formatBudget(
  amount: number | null,
  currency: string | null,
): string | null {
  if (amount === null || amount === undefined) return null;
  const code = currency?.trim() || "USD";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    maximumFractionDigits: 0,
  }).format(amount);
}

function computeDaysToGo(
  startDate: string | null | undefined,
  viewerTime: DateTimeContext | null,
): number | null {
  const days = calendarDaysUntilViewerDate(startDate, new Date(), viewerTime);
  return days === null || days <= 0 ? null : days;
}

function formatDateRange(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  viewerTime: DateTimeContext | null,
): string | null {
  if (!startDate && !endDate) return null;
  const fmt = (d: string) =>
    formatViewerCalendarDate(
      d,
      {
        month: "short",
        day: "numeric",
        year: "numeric",
      },
      viewerTime,
    ) ?? d;
  if (startDate && endDate && startDate !== endDate)
    return `${fmt(startDate)} - ${fmt(endDate)}`;
  return fmt(startDate ?? endDate ?? "");
}

function buildVenueDisplay(
  venueName: string | null | undefined,
  venueAddress: string | null | undefined,
): string | null {
  if (!venueName && !venueAddress) return null;
  return venueName ?? venueAddress ?? null;
}

/**
 * Tone tracks the live readiness the progress bar shows, using the same bands as the backend's
 * statusFromScore. Deriving both from one signal means the chip and the % can never contradict —
 * e.g. a 100% service is never "at risk", and a freshly-added (low-%) service reads consistently.
 * (Previously the tone scanned stale generation-time `validationWarnings`/`readiness.planning`,
 * which left fully-progressed services frozen on their original AI assessment.)
 */
function serviceTone(readiness: number): EventorchTone {
  if (readiness < 40) return "risk";
  if (readiness < 70) return "warn";
  return "ok";
}

function serviceReadiness(service: PlanningServiceNode) {
  const raw = service.progressPercent;
  if (raw === null || raw === undefined || Number.isNaN(raw)) return 0;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * Lists internal duties that older generators incorrectly persisted as
 * services. This compatibility boundary can be removed after legacy plans have
 * been regenerated from the external-service-only backend catalog.
 */
const legacyInternalServiceCodes = new Set([
  "action-tracking",
  "analyst-briefings",
  "audience-q-and-a",
  "awards-protocol",
  "board-pack-distribution",
  "breakout-mgmt",
  "candidate-mgmt",
  "ceo-stage-mgmt",
  "client-feedback",
  "client-vip-handling",
  "confidentiality-controls",
  "conversation-prompts",
  "cpd-tracking",
  "early-adopter-programme",
  "embargo-mgmt",
  "employer-branding",
  "evening-programme",
  "executive-briefings",
  "exhibitor-management",
  "facilitator-management",
  "financial-disclosure",
  "gala-protocol",
  "governance-documentation",
  "investor-briefings",
  "ir-collateral",
  "lead-capture-pipeline",
  "learning-design",
  "media-list-mgmt",
  "media-press-pack",
  "minute-taking",
  "offsite-venue-vetting",
  "one-on-one-scheduling",
  "post-briefing-distribution",
  "post-event-pipeline",
  "post-event-survey",
  "press-kit",
  "recording-distribution",
  "recruiter-mgmt",
  "regulatory-disclosure",
  "regulatory-filings",
  "retreat-programme",
  "session-programme-design",
  "shareholder-registration",
  "speaker-content-prep",
  "sponsor-activations",
  "strategy-content-curation",
  "summit-output-publication",
  "table-plan-mgmt",
  "vip-host-allocation",
]);

/**
 * Keeps the Services workspace external-provider-only. Finance, governance,
 * approvals, and internal delivery actions are projected through their owning
 * capabilities instead of acquiring service/provider state.
 */
function isExternalServiceNode(service: PlanningServiceNode): boolean {
  if (service.category === "FINANCE_AND_PROCUREMENT") return false;
  if (service.category === "GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT")
    return false;
  const code = service.serviceCode?.startsWith("service-")
    ? service.serviceCode.slice("service-".length)
    : service.serviceCode;
  return !legacyInternalServiceCodes.has(code ?? "");
}

/** Converts backend service nodes into the compact view model used by the 5C shell. */
function buildServices(
  snapshot: PlanningDashboardSnapshot,
): readonly EventorchService[] {
  return snapshot.serviceGraph.nodes
    .filter(isExternalServiceNode)
    .map((service) => {
      const owner =
        service.owner?.ownerName ??
        service.owner?.ownerRole ??
        service.suggestedOwnerRole ??
        "Unassigned";
      const requirements = (service.requirements ?? [])
        .map((item) => item.description)
        .filter((item): item is string => Boolean(item));
      const deliverables = (service.deliverables ?? [])
        .map((item) => item.name)
        .filter((item): item is string => Boolean(item));
      const dependencyReasons = (service.serviceDependencies?.dependsOn ?? [])
        .map((item) => item.reason ?? item.serviceId)
        .filter((item): item is string => Boolean(item));
      const dependencies =
        dependencyReasons.length > 0
          ? dependencyReasons
          : (service.dependencies ?? []);
      const readiness = serviceReadiness(service);

      return {
        id: service.id,
        code: generateServiceCode(service.label, service.id),
        name: service.label,
        scope: service.scope?.known[0] ?? service.description ?? "",
        category: humanize(service.category),
        capability: service.capabilityType ?? null,
        owner,
        ownerInitials: initialsFromName(owner),
        readiness,
        tone: serviceTone(readiness),
        isAtRisk: service.lifecycleStatus === "AT_RISK",
        provider:
          service.provider?.providerName ??
          (service.provider?.providerKnown === false ? "Unassigned" : "—"),
        risksCount: (service.riskIds ?? []).length,
        requirements,
        deliverables,
        acceptanceCriteria: service.acceptanceCriteria ?? [],
        constraints: (service.constraints ?? []).map((c) => ({
          description: c.description ?? null,
          type: c.type ?? null,
          severity: c.severity ?? null,
        })),
        dependencies,
        assignedMember: service.assignedMember ?? null,
      };
    });
}

/** Converts backend capability nodes into the shared Coordination delivery model. */
function buildCapabilities(
  snapshot: PlanningDashboardSnapshot,
  services: readonly EventorchService[],
): readonly EventorchCapability[] {
  return snapshot.capabilities.map((node, index) => {
    // Single source of truth: a service belongs to a capability iff its
    // capabilityType matches. The count, the rail, and the progress all derive
    // from this same membership set, so they can never disagree.
    const ownedServices = services.filter(
      (service) => service.capability === node.capability,
    );
    // Progress is a service measure. A capability holding only tasks reports 0
    // rather than a misleading number derived from work that has no readiness
    // score — Team & Delivery is the case that matters here.
    const progress = ownedServices.length
      ? Math.round(
          ownedServices.reduce(
            (total, service) => total + service.readiness,
            0,
          ) / ownedServices.length,
        )
      : 0;
    const status: EventorchTone =
      progress >= 80 ? "ok" : progress >= 55 ? "warn" : "risk";

    return {
      capability: node.capability,
      id: node.capability,
      name: node.name,
      description: node.description,
      tone: streamTones[index % streamTones.length],
      serviceIds: ownedServices.map((service) => service.id),
      services: ownedServices.length,
      tasks: node.tasks ?? [],
      progress,
      status,
    };
  });
}

function buildRisks(
  snapshot: PlanningDashboardSnapshot,
): readonly EventorchRisk[] {
  return snapshot.riskGraph.nodes.map((risk, index) => {
    const level = normaliseRiskLevel(`${risk.likelihood} ${risk.impact}`);

    return {
      code: risk.riskCode ?? `R-${String(index + 1).padStart(2, "0")}`,
      title: risk.risk,
      note: risk.mitigation ?? "Mitigation details pending.",
      likelihood: level === "crit" ? 4 : level === "high" ? 3 : 2,
      impact: level === "crit" ? 5 : level === "high" ? 4 : 3,
      level,
      owner: "Unassigned",
      mitigation: risk.mitigation ?? "No mitigation recorded yet.",
      serviceCode: risk.linkedServiceIds[0] ?? "N/A",
    };
  });
}

function buildDependencyNodes(
  services: readonly EventorchService[],
): readonly EventorchDependencyNode[] {
  return services.slice(0, nodePositions.length).map((service, index) => ({
    code: service.code,
    name: service.name,
    lane: service.capability ?? "unassigned",
    position: nodePositions[index],
  }));
}

function buildDependencyEdges(
  snapshot: PlanningDashboardSnapshot,
): readonly EventorchDependencyEdge[] {
  return snapshot.dependencyGraph.edges
    .slice(0, edgePaths.length)
    .map((edge, index) => ({
      from: edge.fromNode,
      to: edge.toNode,
      path: edgePaths[index],
      highlighted:
        edge.criticality.toLowerCase().includes("critical") || index < 2,
    }));
}

function buildData(
  snapshot: PlanningDashboardSnapshot,
  blueprint?: EventBlueprint | null,
  viewerTime?: DateTimeContext | null,
): EventorchData {
  const services = buildServices(snapshot);
  const capabilities = buildCapabilities(snapshot, services);
  const risks = buildRisks(snapshot);

  const categoryLabel =
    eventTypeOptions.find((o) => o.value === snapshot.overview.category)
      ?.label ?? snapshot.overview.category.replaceAll("_", " ");

  return {
    planId: snapshot.overview.planId,
    event: {
      name: snapshot.overview.eventName ?? blueprint?.name ?? "Untitled event",
      client:
        blueprint?.organizer && !blueprint.fallbackFields.includes("organizer")
          ? blueprint.organizer
          : categoryLabel,
      code:
        snapshot.overview.eventCode ??
        snapshot.overview.eventId?.slice(0, 8).toUpperCase() ??
        snapshot.overview.planId.slice(0, 8).toUpperCase(),
      slug: snapshot.overview.eventSlug ?? null,
      createdByName: snapshot.overview.createdByName ?? null,
      // An event remains current throughout its scheduled dates. Use the end
      // date when one is available so a multi-day event is only marked past
      // after it has finished, and compare date-only values so an event today
      // is not marked past because of the current time of day.
      isDatePast: (() => {
        const lastEventDate =
          snapshot.overview.endDate ?? snapshot.overview.startDate;
        if (!lastEventDate) return false;
        return isCalendarDateBeforeViewerToday(
          lastEventDate,
          new Date(),
          viewerTime,
        );
      })(),
      venue:
        buildVenueDisplay(
          snapshot.overview.venueName,
          snapshot.overview.venueAddress,
        ) ??
        (blueprint?.venue && !blueprint.fallbackFields.includes("venue")
          ? blueprint.venue
          : null),
      venueAddress:
        snapshot.overview.venueAddress ??
        (blueprint?.venue && blueprint.venue.includes("—")
          ? blueprint.venue.split("—")[1]?.trim()
          : null),
      dates:
        formatDateRange(
          snapshot.overview.startDate,
          snapshot.overview.endDate,
          viewerTime ?? null,
        ) ??
        (blueprint?.dateRange && !blueprint.fallbackFields.includes("dateRange")
          ? blueprint.dateRange
          : null),
      timezone: snapshot.overview.timezone ?? null,
      daysToGo: computeDaysToGo(
        snapshot.overview.startDate,
        viewerTime ?? null,
      ),
      attendees:
        snapshot.overview.attendeeCount !== null
          ? snapshot.overview.attendeeCount
          : blueprint?.expectedAttendance &&
              !blueprint.fallbackFields.includes("expectedAttendance")
            ? blueprint.expectedAttendance
            : null,
      budgetLabel:
        snapshot.overview.planningBudget !== null
          ? formatBudget(
              Number(snapshot.overview.planningBudget),
              snapshot.overview.planningCurrency,
            )
          : blueprint?.budget && !blueprint.fallbackFields.includes("budget")
            ? formatBudget(blueprint.budget, null)
            : null,
      classification:
        snapshot.overview.primarySubtype?.replaceAll("_", " ") ??
        snapshot.overview.category,
      owner:
        blueprint?.organizer && !blueprint.fallbackFields.includes("organizer")
          ? blueprint.organizer
          : "Planner",
      ownerRole: "Planning owner",
      corporateClient: snapshot.overview.corporateClient ?? null,
      leadPlannerName: snapshot.overview.leadPlannerName ?? null,
      planningDeadline: snapshot.overview.planningDeadline ?? null,
      planningCurrency: snapshot.overview.planningCurrency ?? null,
      description: snapshot.overview.description ?? null,
    },
    readiness: {
      overall: snapshot.readiness.planning.score,
      streams: capabilities.map((capability) => ({
        name: capability.name,
        value: capability.progress,
        tone: capability.status,
      })),
    },
    coordinationHandover: {
      outcome: snapshot.coordinationHandover.outcome,
      coveragePercent: snapshot.coordinationHandover.coveragePercent,
      blockerCount: snapshot.coordinationHandover.blockerCount,
      warningCount: snapshot.coordinationHandover.warningCount,
      canApprove: snapshot.coordinationHandover.canApprove,
      groups: snapshot.coordinationHandover.groups.map((group) => ({
        code: group.code,
        label: group.label,
        checks: group.checks.map((check) => ({
          code: check.code,
          group: check.group,
          label: check.label,
          detail: check.detail,
          severity: check.severity,
          complete: check.complete,
          route: check.route ?? null,
          references: (check.references ?? []).map((reference) => ({
            type: reference.type,
            id: reference.id,
            label: reference.label,
          })),
        })),
      })),
    },
    definitionOfDone: {
      canApprove: snapshot.definitionOfDone.canApprove,
      items: snapshot.definitionOfDone.items.map(
        (item): EventorchDoDItem => ({
          code: item.code,
          label: item.label,
          complete: item.complete,
          detail: item.detail,
        }),
      ),
    },
    objectives: snapshot.overview.objectives.map((text) => ({
      text,
      metric: null,
    })),
    stakeholders: [],
    capabilities,
    services,
    risks,
    budget: null,
    feed: [],
    schedule: buildSchedule(snapshot, new Date()),
    dependencyNodes: buildDependencyNodes(services),
    dependencyEdges: buildDependencyEdges(snapshot),
  };
}

export function useEventorchDesignData() {
  const viewerTime = useViewerDateTimeContext();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId);
  const blueprint = usePlannerEventBlueprint(eventId);
  const refetchSnapshot = snapshot.refetch;
  const refetchBlueprint = blueprint.refetch;

  return useMemo(
    () => ({
      data: snapshot.data
        ? buildData(snapshot.data, blueprint.data, viewerTime)
        : null,
      eventId,
      eventStatus: blueprint.data?.status ?? null,
      eventPhaseStates: blueprint.data?.phaseStates ?? null,
      eventStageStates: blueprint.data?.stageStates ?? null,
      eventStartDate: snapshot.data?.overview.startDate ?? null,
      isFetching: snapshot.isFetching || blueprint.isFetching,
      isError: snapshot.isError || blueprint.isError,
      retry: () => {
        void refetchSnapshot();
        void refetchBlueprint();
      },
      isEmpty:
        !eventId ||
        (!snapshot.data && !snapshot.isFetching && !snapshot.isError),
    }),
    [
      eventId,
      snapshot.data,
      snapshot.isError,
      snapshot.isFetching,
      refetchSnapshot,
      blueprint.data,
      viewerTime,
      blueprint.isFetching,
      blueprint.isError,
      refetchBlueprint,
    ],
  );
}
