import type {
  GanttItem,
  GanttLane,
  GanttRange,
  GanttTone,
} from "@eventorch/ui/components/gantt/index";
import {
  asIsoInstant,
  calendarDateToLocalDate,
} from "@eventorch/ui/lib/utils/date-time";

import {
  computeDepths,
  groupByCapability,
  resolveServiceEdges,
  UNASSIGNED_LANE_ID,
  type CapabilityFields,
  type DependencyEdgeFields,
} from "@/features/service-engagements/utilities/service-graph-model";
import type {
  EventCapability,
  ServiceRequirementStatus,
  ServiceTiming,
} from "@eventorch/api/contracts/corporate-planning";

// Provisional constants — heuristic until the catalog supplies real lead-times/durations.
const DAY_MS = 24 * 60 * 60 * 1000;
const PRE_WINDOW_DAYS = 30;
const POST_WINDOW_DAYS = 14;
const HYBRID_LEAD_DAYS = 5;
const BUCKET_DURATION_DAYS: Record<ServiceTiming, number> = {
  PRE_EVENT: 7,
  HYBRID: 5,
  EVENT_DAY: 1,
  POST_EVENT: 3,
};
const LANE_ACCENTS = [
  "bg-success",
  "bg-primary",
  "bg-primary",
  "bg-[var(--primary)]",
  "bg-danger",
] as const;
const SCOPED_STATUSES: ReadonlySet<string> = new Set([
  "SCOPED",
  "VALIDATED",
  "READY_FOR_COORDINATION",
  "CONFIRMED",
]);

/** The fields the engine reads off a service. PlanningServiceNode is assignable to this. */
export interface SchedulableService {
  readonly id: string;
  readonly serviceCode: string | null;
  readonly label: string;
  readonly status: ServiceRequirementStatus;
  readonly timing: ServiceTiming;
  readonly capabilityType: EventCapability | null;
  readonly riskIds: readonly string[];
  readonly readiness: { readonly planning: string | null } | null;
  readonly durationDays?: number | null;
  readonly finishByOffsetDays?: number | null;
}

/** Structural input — PlanningDashboardSnapshot satisfies this, so the snapshot flows in directly. */
export interface ScheduleInput {
  readonly overview: {
    readonly startDate: string | null;
    readonly endDate: string | null;
  };
  readonly capabilities: readonly CapabilityFields[];
  readonly serviceGraph: { readonly nodes: readonly SchedulableService[] };
  readonly dependencyGraph: { readonly edges: readonly DependencyEdgeFields[] };
}

export interface ScheduledItem extends GanttItem {
  /** Total float in whole days. 0 = on the critical path. Negative = over-constrained. */
  readonly floatDays: number;
  readonly critical: boolean;
}

export interface Schedule {
  readonly range: GanttRange;
  readonly lanes: GanttLane[];
  readonly items: ScheduledItem[];
  readonly nowMarker: Date;
  readonly criticalServiceIds: ReadonlySet<string>;
  readonly criticalEdgeIds: ReadonlySet<string>;
}

function parseEventDate(value: string | null): Date | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return calendarDateToLocalDate(value);
  const instant = asIsoInstant(value);
  return instant ? new Date(instant) : null;
}

function serviceTone(service: SchedulableService): GanttTone {
  const planning = service.readiness?.planning ?? null;
  if (planning === "BLOCKED" || planning === "NOT_READY") return "risk";
  if (service.riskIds.length > 0) return "warn";
  if (SCOPED_STATUSES.has(service.status)) return "ok";
  return "neutral";
}

function regionFor(
  timing: ServiceTiming,
  eventStart: Date,
  eventEnd: Date,
  range: GanttRange,
): readonly [number, number] {
  switch (timing) {
    case "EVENT_DAY":
      return [eventStart.getTime(), eventEnd.getTime()];
    case "POST_EVENT":
      return [eventEnd.getTime(), range.end.getTime()];
    case "HYBRID":
      return [
        eventStart.getTime() - HYBRID_LEAD_DAYS * DAY_MS,
        eventEnd.getTime(),
      ];
    case "PRE_EVENT":
    default:
      return [range.start.getTime(), eventStart.getTime()];
  }
}

export function buildSchedule(
  input: ScheduleInput,
  now: Date,
): Schedule | null {
  const eventStart = parseEventDate(input.overview.startDate);
  if (!eventStart) return null;
  const parsedEnd = parseEventDate(input.overview.endDate);
  const eventEnd =
    parsedEnd && parsedEnd.getTime() >= eventStart.getTime()
      ? parsedEnd
      : eventStart;

  const range: GanttRange = {
    start: new Date(eventStart.getTime() - PRE_WINDOW_DAYS * DAY_MS),
    end: new Date(eventEnd.getTime() + POST_WINDOW_DAYS * DAY_MS),
  };

  const services = input.serviceGraph.nodes;
  const groups = groupByCapability(services, input.capabilities);

  const lanes: GanttLane[] = groups.map((group, index) => ({
    id: group.id,
    label: group.name,
    accent:
      group.id === UNASSIGNED_LANE_ID
        ? "bg-foreground-muted"
        : LANE_ACCENTS[index % LANE_ACCENTS.length],
    meta: `${group.serviceIds.length} service${group.serviceIds.length === 1 ? "" : "s"}`,
    progress: group.progress ?? undefined,
  }));

  const laneOf = new Map<string, string>();
  groups.forEach((group) =>
    group.serviceIds.forEach((id) => laneOf.set(id, group.id)),
  );

  // Resolve edges to canonical ids, then keep only forward edges (target deeper than
  // source) so any cycle in the dependency data is broken — same guard the graph uses.
  const allEdges = resolveServiceEdges(services, input.dependencyGraph.edges);
  const depths = computeDepths(
    services.map((s) => s.id),
    allEdges.map((e) => ({ source: e.source, target: e.target })),
  );
  const edges = allEdges.filter(
    (e) => (depths.get(e.target) ?? 0) > (depths.get(e.source) ?? 0),
  );

  const byId = new Map<string, SchedulableService>();
  services.forEach((s) => byId.set(s.id, s));
  const predecessors = new Map<string, string[]>();
  const successors = new Map<string, string[]>();
  edges.forEach((e) => {
    (
      predecessors.get(e.target) ??
      predecessors.set(e.target, []).get(e.target)!
    ).push(e.source);
    (
      successors.get(e.source) ?? successors.set(e.source, []).get(e.source)!
    ).push(e.target);
  });

  const durationMs = (s: SchedulableService): number =>
    (s.durationDays ??
      BUCKET_DURATION_DAYS[s.timing] ??
      BUCKET_DURATION_DAYS.PRE_EVENT) * DAY_MS;

  const deadlineMs = (s: SchedulableService): number => {
    if (s.finishByOffsetDays != null)
      return eventStart.getTime() - s.finishByOffsetDays * DAY_MS;
    const [, regionEnd] = regionFor(s.timing, eventStart, eventEnd, range);
    return regionEnd;
  };

  // Process order: ascending depth (topological over forward edges).
  const order = [...services].sort(
    (a, b) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0),
  );

  // Forward pass — earliest start/finish.
  const earlyStart = new Map<string, number>();
  const earlyFinish = new Map<string, number>();
  for (const s of order) {
    const preds = predecessors.get(s.id) ?? [];
    const start =
      preds.length === 0
        ? range.start.getTime()
        : Math.max(
            ...preds.map((p) => earlyFinish.get(p) ?? range.start.getTime()),
          );
    earlyStart.set(s.id, start);
    earlyFinish.set(s.id, start + durationMs(byId.get(s.id)!));
  }

  // Backward pass — latest finish/start, anchored on each service's own deadline.
  const lateFinish = new Map<string, number>();
  const lateStart = new Map<string, number>();
  for (const s of [...order].reverse()) {
    const succs = successors.get(s.id) ?? [];
    const ownDeadline = deadlineMs(byId.get(s.id)!);
    const finish =
      succs.length === 0
        ? ownDeadline
        : Math.min(
            ownDeadline,
            ...succs.map((c) => lateStart.get(c) ?? ownDeadline),
          );
    lateFinish.set(s.id, finish);
    lateStart.set(s.id, finish - durationMs(byId.get(s.id)!));
  }

  const criticalServiceIds = new Set<string>();
  const rowCounter = new Map<string, number>();
  const items: ScheduledItem[] = services.map((service) => {
    // Deadline-driven schedule: bars sit at the As-Late-As-Possible position
    // (lateStart→lateFinish). Float measures slack against the earliest the work
    // could begin (earlyStart), so zero float means the work is pinned to its deadline.
    const es = earlyStart.get(service.id) ?? range.start.getTime();
    const ls = lateStart.get(service.id) ?? es;
    const lf = lateFinish.get(service.id) ?? ls;
    const floatDays = Math.round((ls - es) / DAY_MS);
    const critical = Math.abs(floatDays) < 1;
    if (critical) criticalServiceIds.add(service.id);

    const laneId = laneOf.get(service.id) ?? UNASSIGNED_LANE_ID;
    const depth = depths.get(service.id) ?? 0;
    const rowKey = `${laneId}:${depth}`;
    const rowIndex = rowCounter.get(rowKey) ?? 0;
    rowCounter.set(rowKey, rowIndex + 1);

    return {
      id: service.id,
      laneId,
      label: service.label,
      start: new Date(ls),
      end: new Date(lf),
      tone: serviceTone(service),
      progress: SCOPED_STATUSES.has(service.status) ? 100 : 0,
      dependencyIds: (predecessors.get(service.id) ?? []).slice(),
      row: rowIndex % 2,
      floatDays,
      critical,
    };
  });

  // Critical edges: forward edges whose both endpoints are critical.
  const criticalEdgeIds = new Set<string>();
  edges.forEach((e) => {
    if (criticalServiceIds.has(e.source) && criticalServiceIds.has(e.target)) {
      criticalEdgeIds.add(e.id);
    }
  });

  return {
    range,
    lanes,
    items,
    nowMarker: now,
    criticalServiceIds,
    criticalEdgeIds,
  };
}
