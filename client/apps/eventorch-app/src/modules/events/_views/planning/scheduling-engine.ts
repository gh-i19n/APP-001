import type { GanttItem, GanttLane, GanttRange, GanttTone } from '@eventorch/ui/lib/gantt';

import type { ServiceRequirementStatus, ServiceTiming } from '../../types/corporate-planning';
import {
  computeDepths,
  groupByWorkstream,
  resolveServiceEdges,
  UNASSIGNED_LANE_ID,
  type DependencyEdgeFields,
  type WorkstreamFields,
} from './service-graph-model';

// Provisional constants — heuristic until the catalog supplies real lead-times/durations.
const DAY_MS = 24 * 60 * 60 * 1000;
const PRE_WINDOW_DAYS = 30;
const POST_WINDOW_DAYS = 14;
const STAGGER_DAYS = 3;
const HYBRID_LEAD_DAYS = 5;
const BUCKET_DURATION_DAYS: Record<ServiceTiming, number> = {
  PRE_EVENT: 7,
  HYBRID: 5,
  EVENT_DAY: 1,
  POST_EVENT: 3,
};
const LANE_ACCENTS = ['bg-ok', 'bg-accent', 'bg-info', 'bg-[var(--stream-copper)]', 'bg-risk'] as const;
const SCOPED_STATUSES: ReadonlySet<string> = new Set([
  'SCOPED',
  'VALIDATED',
  'READY_FOR_COORDINATION',
  'CONFIRMED',
]);

/** The fields the engine reads off a service. PlanningServiceNode is assignable to this. */
export interface SchedulableService {
  readonly id: string;
  readonly serviceCode: string | null;
  readonly label: string;
  readonly status: ServiceRequirementStatus;
  readonly timing: ServiceTiming;
  readonly workstreamId: string | null;
  readonly riskIds: readonly string[];
  readonly readiness: { readonly planning: string | null } | null;
  readonly durationDays?: number | null;
  readonly finishByOffsetDays?: number | null;
}

/** Structural input — PlanningDashboardSnapshot satisfies this, so the snapshot flows in directly. */
export interface ScheduleInput {
  readonly overview: { readonly startDate: string | null; readonly endDate: string | null };
  readonly workstreams: readonly WorkstreamFields[];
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
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi);
}

function serviceTone(service: SchedulableService): GanttTone {
  const planning = service.readiness?.planning ?? null;
  if (planning === 'BLOCKED' || planning === 'NOT_READY') return 'risk';
  if (service.riskIds.length > 0) return 'warn';
  if (SCOPED_STATUSES.has(service.status)) return 'ok';
  return 'neutral';
}

function regionFor(
  timing: ServiceTiming,
  eventStart: Date,
  eventEnd: Date,
  range: GanttRange,
): readonly [number, number] {
  switch (timing) {
    case 'EVENT_DAY':
      return [eventStart.getTime(), eventEnd.getTime()];
    case 'POST_EVENT':
      return [eventEnd.getTime(), range.end.getTime()];
    case 'HYBRID':
      return [eventStart.getTime() - HYBRID_LEAD_DAYS * DAY_MS, eventEnd.getTime()];
    case 'PRE_EVENT':
    default:
      return [range.start.getTime(), eventStart.getTime()];
  }
}

export function buildSchedule(input: ScheduleInput, now: Date): Schedule | null {
  const eventStart = parseEventDate(input.overview.startDate);
  if (!eventStart) return null;
  const parsedEnd = parseEventDate(input.overview.endDate);
  const eventEnd = parsedEnd && parsedEnd.getTime() >= eventStart.getTime() ? parsedEnd : eventStart;

  const range: GanttRange = {
    start: new Date(eventStart.getTime() - PRE_WINDOW_DAYS * DAY_MS),
    end: new Date(eventEnd.getTime() + POST_WINDOW_DAYS * DAY_MS),
  };

  const services = input.serviceGraph.nodes;
  const groups = groupByWorkstream(services, input.workstreams);

  const lanes: GanttLane[] = groups.map((group, index) => ({
    id: group.id,
    label: group.name,
    accent: group.id === UNASSIGNED_LANE_ID ? 'bg-ink-3' : LANE_ACCENTS[index % LANE_ACCENTS.length],
    meta: `${group.serviceIds.length} service${group.serviceIds.length === 1 ? '' : 's'}`,
    progress: group.progress ?? undefined,
  }));

  const laneOf = new Map<string, string>();
  groups.forEach((group) => group.serviceIds.forEach((id) => laneOf.set(id, group.id)));

  const edges = resolveServiceEdges(services, input.dependencyGraph.edges);
  const depths = computeDepths(services.map((service) => service.id), edges);
  const dependencyIdsByService = new Map<string, string[]>();
  edges.forEach((edge) => {
    const dependencies = dependencyIdsByService.get(edge.target) ?? [];
    dependencies.push(edge.source);
    dependencyIdsByService.set(edge.target, dependencies);
  });

  const rowCounter = new Map<string, number>();
  const items: GanttItem[] = services.map((service) => {
    const depth = depths.get(service.id) ?? 0;
    const [regionStart, regionEnd] = regionFor(service.timing, eventStart, eventEnd, range);
    const startMs = clamp(regionStart + depth * STAGGER_DAYS * DAY_MS, regionStart, regionEnd);
    const durationDays = BUCKET_DURATION_DAYS[service.timing] ?? BUCKET_DURATION_DAYS.PRE_EVENT;
    const endMs = clamp(startMs + durationDays * DAY_MS, startMs, regionEnd);
    const laneId = laneOf.get(service.id) ?? UNASSIGNED_LANE_ID;
    const rowKey = `${laneId}:${depth}`;
    const rowIndex = rowCounter.get(rowKey) ?? 0;
    rowCounter.set(rowKey, rowIndex + 1);
    return {
      id: service.id,
      laneId,
      label: service.label,
      start: new Date(startMs),
      end: new Date(endMs),
      tone: serviceTone(service),
      progress: SCOPED_STATUSES.has(service.status) ? 100 : 0,
      dependencyIds: dependencyIdsByService.get(service.id) ?? [],
      row: rowIndex % 2,
    };
  });

  return { range, lanes, items, nowMarker: now };
}
