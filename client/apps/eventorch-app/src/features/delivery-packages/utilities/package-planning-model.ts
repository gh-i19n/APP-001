import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import type {
  DeliveryPackage,
  PackageDependency,
  PackageScheduleWindow,
  ServiceDependency,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  GanttItem,
  GanttLane,
  GanttRange,
} from "@eventorch/ui/components/gantt/index";
import { calendarDateToLocalDate } from "@eventorch/ui/lib/utils/date-time";

const DAY_MS = 86_400_000;
export const PACKAGE_SCHEDULE_WINDOW_ORDER: readonly PackageScheduleWindow[] = [
  "PRE_EVENT",
  "EVENT_DAY",
  "POST_EVENT",
  "HYBRID",
];
export const UNSCHEDULED_PACKAGE_LANE_ID = "UNSCHEDULED";

export interface PackagePlanningModel {
  readonly depthByPackageId: ReadonlyMap<string, number>;
  readonly criticalDependencyIds: ReadonlySet<string>;
  readonly criticalServiceDependencyIds: ReadonlySet<string>;
  readonly criticalPackageIds: ReadonlySet<string>;
  readonly suggestedDependencies: readonly PackageDependencySuggestion[];
  readonly range: GanttRange;
  readonly lanes: readonly GanttLane[];
  readonly items: readonly GanttItem[];
  /**
   * Packages the planner has never actually scheduled. Their timeline bars are
   * placeholders derived from the event date, so the page must never present
   * them as agreed dates — this set is what lets the UI say so out loud.
   */
  readonly provisionalPackageIds: ReadonlySet<string>;
  /**
   * Packages whose real dates fall outside a sensible window around the event
   * (see {@link SCHEDULE_SANITY_LEAD_DAYS}). Usually a data-entry or seeding
   * mistake, so it is surfaced for the planner rather than silently drawn.
   */
  readonly implausiblePackageIds: ReadonlySet<string>;
}

export interface PackageDependencySuggestion {
  readonly id: string;
  readonly predecessorPackageId: string;
  readonly successorPackageId: string;
  readonly reason: string;
  readonly confidence: "HIGH" | "MEDIUM" | "LOW";
}

interface CriticalPathEdge {
  readonly id: string;
  readonly kind: "PACKAGE" | "SERVICE";
  readonly predecessorPackageId: string;
  readonly successorPackageId: string;
  readonly lagDays: number;
}

/**
 * Checks whether a proposed directed edge would close a path back to its
 * starting package. Waived edges are historical and no longer constrain work.
 */
export function wouldCreatePackageDependencyCycle(
  dependencies: readonly PackageDependency[],
  predecessorPackageId: string,
  successorPackageId: string,
): boolean {
  const outgoing = new Map<string, Set<string>>();
  dependencies
    .filter((dependency) => dependency.status !== "WAIVED")
    .forEach((dependency) => {
      const successors =
        outgoing.get(dependency.predecessorPackageId) ?? new Set<string>();
      successors.add(dependency.successorPackageId);
      outgoing.set(dependency.predecessorPackageId, successors);
    });

  /** Walks each downstream package once while looking for the new predecessor. */
  function canReach(current: string, visited: Set<string>): boolean {
    if (current === predecessorPackageId) return true;
    if (!visited.add(current)) return false;
    return [...(outgoing.get(current) ?? [])].some((next) =>
      canReach(next, visited),
    );
  }

  return (
    predecessorPackageId === successorPackageId ||
    canReach(successorPackageId, new Set())
  );
}

interface DependencyRule {
  readonly predecessor: readonly string[];
  readonly successor: readonly string[];
  readonly reason: string;
  readonly confidence: PackageDependencySuggestion["confidence"];
}

const DEPENDENCY_RULES: readonly DependencyRule[] = [
  {
    predecessor: ["brand", "compliance", "readiness", "governance"],
    successor: ["registration", "delegate", "arrival", "attendee", "guest"],
    reason:
      "Delegate-facing journeys usually need approved brand, compliance, and readiness guidance before launch.",
    confidence: "HIGH",
  },
  {
    predecessor: ["venue", "site", "floor", "hospitality"],
    successor: ["production", "broadcast", "stage", "av", "media"],
    reason:
      "Production planning depends on confirmed site constraints, access, rigging limits, and hospitality operations.",
    confidence: "HIGH",
  },
  {
    predecessor: ["registration", "delegate", "arrival", "guest"],
    successor: ["hospitality", "catering", "meal", "accommodation"],
    reason:
      "Hospitality quantities and service timings usually depend on confirmed delegate flow and attendance data.",
    confidence: "MEDIUM",
  },
  {
    predecessor: ["speaker", "plenary", "program", "programme", "content"],
    successor: ["production", "broadcast", "recording", "stage"],
    reason:
      "Production and broadcast teams need the final programme content before technical rehearsals and recording plans.",
    confidence: "HIGH",
  },
  {
    predecessor: ["venue", "site", "hospitality"],
    successor: ["security", "access", "credential", "usher"],
    reason:
      "Security and access plans depend on the confirmed site layout, entry points, and guest movement model.",
    confidence: "MEDIUM",
  },
  {
    predecessor: ["production", "broadcast", "recording", "media"],
    successor: ["closeout", "post", "report", "archive", "content"],
    reason:
      "Post-event reporting and content wrap-up depend on production records and media deliverables.",
    confidence: "HIGH",
  },
];

/** Converts a date-only API value to the local calendar date used by the timeline. */
function parseDate(value: string | null): Date | null {
  return calendarDateToLocalDate(value);
}

/** Returns the scheduled package duration, with one day as the honest fallback. */
function durationDays(deliveryPackage: DeliveryPackage): number {
  const start = parseDate(deliveryPackage.targetStartDate);
  const end = parseDate(deliveryPackage.targetEndDate);
  if (!start || !end) return 1;
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / DAY_MS) + 1);
}

/**
 * Gives undated packages provisional positions in the pre-event preparation
 * timeline. Event coverage is shown separately and never determines dates.
 *
 * The anchor is deliberately the event date and never "today": a package for a
 * March 2027 event must not be drawn against the month the planner happens to
 * be looking at the page. These dates are placeholders only — every caller
 * marks them through `provisionalPackageIds` so they are never mistaken for a
 * commitment.
 */
function provisionalStart(anchor: Date, index: number): Date {
  return new Date(anchor.getTime() - (index + 1) * 2 * DAY_MS);
}

/**
 * How far before the event a pre-event package may legitimately start. Work
 * scheduled further out than this is almost always wrong data (a stale seed or
 * a mistyped year) rather than genuine long-lead planning, so the page flags it
 * instead of drawing it as an ordinary bar.
 */
const SCHEDULE_SANITY_LEAD_DAYS = 180;

/**
 * Reports whether a package's real dates sit plausibly around the event date.
 * Used to surface data problems (for example a 2026 date on a 2027 event)
 * rather than to silently correct them — the planner owns the fix.
 */
function isImplausibleSchedule(
  start: Date | null,
  end: Date | null,
  eventDate: Date | null,
): boolean {
  if (!eventDate || !start) return false;
  const leadDays = (eventDate.getTime() - start.getTime()) / DAY_MS;
  // Starting long before the event, or finishing after it for pre-event work.
  if (leadDays > SCHEDULE_SANITY_LEAD_DAYS) return true;
  return (end ?? start).getTime() > eventDate.getTime() + 90 * DAY_MS;
}

/** Normalises package text into one lowercase planning signal string. */
function packageSignal(deliveryPackage: DeliveryPackage): string {
  return [
    deliveryPackage.name,
    deliveryPackage.outcome,
    deliveryPackage.scope,
    deliveryPackage.reportingCategory,
    ...deliveryPackage.serviceEngagements.flatMap((service) => [
      service.name,
      service.brief,
    ]),
    ...deliveryPackage.deliverables.flatMap((deliverable) => [
      deliverable.name,
      deliverable.description,
      deliverable.acceptanceCriteria,
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Checks whether a package signal contains any keyword from a rule side. */
function hasAnySignal(signal: string, keywords: readonly string[]): boolean {
  return keywords.some((keyword) => signal.includes(keyword));
}

/**
 * Returns true once this inferred relationship has ever been persisted.
 * Satisfied or waived edges still prove that a planner already handled the
 * suggestion, so toggling the inference layer must never propose it again.
 */
function hasExistingDependency(
  dependencies: readonly PackageDependency[],
  predecessorPackageId: string,
  successorPackageId: string,
): boolean {
  return dependencies.some(
    (dependency) =>
      dependency.predecessorPackageId === predecessorPackageId &&
      dependency.successorPackageId === successorPackageId,
  );
}

/** Uses preparation dates to reject dependencies that run backwards. */
function isPlausibleOrder(
  predecessor: DeliveryPackage,
  successor: DeliveryPackage,
): boolean {
  const predecessorStart = parseDate(predecessor.targetStartDate);
  const successorStart = parseDate(successor.targetStartDate);
  if (predecessorStart && successorStart) {
    return predecessorStart.getTime() <= successorStart.getTime();
  }
  // Event coverage describes what the package supports, not when it must be
  // ready. Without preparation dates, it cannot establish dependency order.
  return true;
}

/**
 * Proposes likely prerequisite edges from event-industry sequencing patterns. These
 * are not persisted until a planner accepts them, so the graph can be helpful
 * without silently changing the delivery plan.
 */
function suggestDependencies(
  packages: readonly DeliveryPackage[],
  dependencies: readonly PackageDependency[],
): readonly PackageDependencySuggestion[] {
  const signals = new Map(
    packages.map((item) => [item.id, packageSignal(item)] as const),
  );
  const suggestions: PackageDependencySuggestion[] = [];
  // Tracks unordered package pairs that already produced a suggestion. When two
  // packages share a start date (or only a schedule window), isPlausibleOrder
  // accepts both orderings, so the same relationship would otherwise surface
  // twice — once as "may block" and once as "may be blocked by" — and draw two
  // opposing edges on the canvas. One inferred edge per pair is the invariant.
  const suggestedPairs = new Set<string>();
  for (const predecessor of packages) {
    for (const successor of packages) {
      if (predecessor.id === successor.id) continue;
      if (!isPlausibleOrder(predecessor, successor)) continue;
      if (hasExistingDependency(dependencies, predecessor.id, successor.id))
        continue;
      // A planner who already recorded the reverse edge has settled this
      // relationship; proposing the mirror image would contradict their plan.
      if (hasExistingDependency(dependencies, successor.id, predecessor.id))
        continue;
      const pairKey = [predecessor.id, successor.id].sort().join("::");
      if (suggestedPairs.has(pairKey)) continue;

      const predecessorSignal = signals.get(predecessor.id) ?? "";
      const successorSignal = signals.get(successor.id) ?? "";
      const rule = DEPENDENCY_RULES.find(
        (candidate) =>
          hasAnySignal(predecessorSignal, candidate.predecessor) &&
          hasAnySignal(successorSignal, candidate.successor),
      );
      if (!rule) continue;

      suggestedPairs.add(pairKey);
      suggestions.push({
        id: `suggestion-${predecessor.id}-${successor.id}`,
        predecessorPackageId: predecessor.id,
        successorPackageId: successor.id,
        reason: rule.reason,
        confidence: rule.confidence,
      });
    }
  }
  return suggestions.slice(0, 8);
}

/**
 * Builds one deterministic graph/timeline projection from package dates and
 * active blocking package dependencies and cross-package service handoffs. The
 * longest duration-weighted path is a planning signal, not a calendar-aware
 * critical path.
 */
export function buildPackagePlanningModel(
  packages: readonly DeliveryPackage[],
  dependencies: readonly PackageDependency[],
  now: Date,
  /**
   * The event's own start date. Placeholder scheduling is measured backwards
   * from here, so the timeline stays anchored to the event the planner is
   * working on instead of the current month.
   */
  eventDate?: string | null,
  serviceDependencies: readonly ServiceDependency[] = [],
): PackagePlanningModel {
  const packageById = new Map(packages.map((item) => [item.id, item] as const));
  const servicePackageById = new Map(
    packages.flatMap((item) =>
      item.serviceEngagements
        .filter(
          (service) =>
            !["CLOSED", "CANCELLED"].includes(service.lifecycleStatus),
        )
        .map((service) => [service.id, item.id] as const),
    ),
  );
  const activePackageEdges: CriticalPathEdge[] = dependencies
    .filter(
      (edge) =>
        edge.status === "ACTIVE" &&
        edge.blocking &&
        packageById.has(edge.predecessorPackageId) &&
        packageById.has(edge.successorPackageId),
    )
    .map((edge) => ({
      id: edge.id,
      kind: "PACKAGE",
      predecessorPackageId: edge.predecessorPackageId,
      successorPackageId: edge.successorPackageId,
      lagDays: edge.lagDays,
    }));
  const activeServiceEdges: CriticalPathEdge[] = serviceDependencies.flatMap(
    (edge) => {
      if (edge.status !== "ACTIVE" || !edge.blocking) return [];
      const predecessorPackageId = servicePackageById.get(
        edge.predecessorServiceId,
      );
      const successorPackageId = servicePackageById.get(
        edge.successorServiceId,
      );
      if (
        !predecessorPackageId ||
        !successorPackageId ||
        predecessorPackageId === successorPackageId
      )
        return [];
      return [
        {
          id: edge.id,
          kind: "SERVICE",
          predecessorPackageId,
          successorPackageId,
          lagDays: 0,
        },
      ];
    },
  );
  // A service handoff becomes a package-level path segment for this summary.
  // Keep that projection acyclic: two independent service handoffs can point
  // in opposite directions between the same packages without the package
  // plans themselves forming a true cycle.
  const activeEdges = [...activePackageEdges];
  activeServiceEdges.forEach((candidate) => {
    const reachable = new Set<string>();
    const pending = [candidate.successorPackageId];
    while (pending.length > 0) {
      const current = pending.pop()!;
      if (current === candidate.predecessorPackageId) return;
      if (reachable.has(current)) continue;
      reachable.add(current);
      activeEdges
        .filter((edge) => edge.predecessorPackageId === current)
        .forEach((edge) => pending.push(edge.successorPackageId));
    }
    activeEdges.push(candidate);
  });
  const incoming = new Map<string, CriticalPathEdge[]>();
  activeEdges.forEach((edge) => {
    incoming.set(edge.successorPackageId, [
      ...(incoming.get(edge.successorPackageId) ?? []),
      edge,
    ]);
  });

  const depthByPackageId = new Map<string, number>();
  const scoreByPackageId = new Map<string, number>();
  const previousEdgeByPackageId = new Map<string, CriticalPathEdge>();
  const visiting = new Set<string>();

  /** Computes graph depth and longest duration-weighted path for one package. */
  function visit(packageId: string): void {
    if (scoreByPackageId.has(packageId) || visiting.has(packageId)) return;
    visiting.add(packageId);
    let bestScore = 0;
    let bestDepth = 0;
    let bestEdge: CriticalPathEdge | undefined;
    for (const edge of incoming.get(packageId) ?? []) {
      visit(edge.predecessorPackageId);
      const candidate =
        (scoreByPackageId.get(edge.predecessorPackageId) ?? 0) + edge.lagDays;
      if (candidate >= bestScore) {
        bestScore = candidate;
        bestDepth = (depthByPackageId.get(edge.predecessorPackageId) ?? 0) + 1;
        bestEdge = edge;
      }
    }
    const item = packageById.get(packageId);
    scoreByPackageId.set(
      packageId,
      bestScore + (item ? durationDays(item) : 1),
    );
    depthByPackageId.set(packageId, bestDepth);
    if (bestEdge) previousEdgeByPackageId.set(packageId, bestEdge);
    visiting.delete(packageId);
  }

  packages.forEach((item) => visit(item.id));
  const criticalPackageIds = new Set<string>();
  const criticalDependencyIds = new Set<string>();
  const criticalServiceDependencyIds = new Set<string>();
  let cursor = [...scoreByPackageId.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0];
  const pathVisited = new Set<string>();
  while (cursor && !pathVisited.has(cursor)) {
    pathVisited.add(cursor);
    criticalPackageIds.add(cursor);
    const edge = previousEdgeByPackageId.get(cursor);
    if (!edge) break;
    if (edge.kind === "PACKAGE") criticalDependencyIds.add(edge.id);
    else criticalServiceDependencyIds.add(edge.id);
    cursor = edge.predecessorPackageId;
  }
  if (
    criticalDependencyIds.size === 0 &&
    criticalServiceDependencyIds.size === 0
  ) {
    criticalPackageIds.clear();
  }

  // Placeholder dates hang off the event date when we know it. Falling back to
  // the earliest real package start (and only then to `now`) keeps the timeline
  // usable for events whose date has not been captured yet.
  const parsedEventDate = parseDate(eventDate ?? null);
  const datedStarts = packages
    .map((item) => parseDate(item.targetStartDate))
    .filter((date): date is Date => date !== null);
  const anchor =
    parsedEventDate ??
    datedStarts.sort((a, b) => a.getTime() - b.getTime())[0] ??
    now;
  const provisionalPackageIds = new Set<string>();
  const implausiblePackageIds = new Set<string>();
  const scheduled = packages.map((item, index) => {
    const realStart = parseDate(item.targetStartDate);
    const realEnd = parseDate(item.targetEndDate);
    // A package counts as scheduled only when the planner gave it a real start.
    // Everything else is drawn as a clearly-marked placeholder.
    if (!realStart) provisionalPackageIds.add(item.id);
    else if (isImplausibleSchedule(realStart, realEnd, parsedEventDate))
      implausiblePackageIds.add(item.id);
    const start = realStart ?? provisionalStart(anchor, index);
    const end =
      realEnd ?? new Date(start.getTime() + durationDays(item) * DAY_MS);
    return { item, start, end };
  });
  const rangeStart = scheduled.reduce(
    (earliest, entry) =>
      entry.start.getTime() < earliest.getTime() ? entry.start : earliest,
    scheduled[0]?.start ?? now,
  );
  const rangeEnd = scheduled.reduce(
    (latest, entry) =>
      entry.end.getTime() > latest.getTime() ? entry.end : latest,
    scheduled[0]?.end ?? new Date(now.getTime() + 14 * DAY_MS),
  );

  return {
    depthByPackageId,
    criticalDependencyIds,
    criticalPackageIds,
    criticalServiceDependencyIds,
    suggestedDependencies: suggestDependencies(packages, dependencies),
    range: {
      start: new Date(rangeStart.getTime() - 2 * DAY_MS),
      end: new Date(rangeEnd.getTime() + 2 * DAY_MS),
    },
    lanes: [
      ...PACKAGE_SCHEDULE_WINDOW_ORDER.map((window) => ({
        id: window,
        label: PACKAGE_SCHEDULE_WINDOW_LABELS[window],
      })),
      ...(scheduled.some(({ item }) => item.scheduleWindow === null)
        ? [{ id: UNSCHEDULED_PACKAGE_LANE_ID, label: "Coverage not set" }]
        : []),
    ],
    items: scheduled.map(({ item, start, end }) => ({
      id: item.id,
      laneId: item.scheduleWindow ?? UNSCHEDULED_PACKAGE_LANE_ID,
      start,
      end,
      label: item.name,
      // A placeholder has no real progress to report, so it stays empty rather
      // than implying work has started against a date nobody agreed.
      progress: provisionalPackageIds.has(item.id)
        ? 0
        : item.lifecycleStatus === "ACCEPTED"
          ? 100
          : item.lifecycleStatus === "DELIVERED"
            ? 80
            : 25,
      // `neutral` is the unscheduled treatment: the shared Gantt renders it as
      // an outlined, hatched bar so it cannot be read as a committed date.
      tone: provisionalPackageIds.has(item.id)
        ? "neutral"
        : implausiblePackageIds.has(item.id)
          ? "warn"
          : item.health === "BLOCKED"
            ? "risk"
            : item.health === "AT_RISK"
              ? "warn"
              : "ok",
      provisional: provisionalPackageIds.has(item.id),
      critical: criticalPackageIds.has(item.id),
      dependencyIds: (incoming.get(item.id) ?? []).map(
        (edge) => edge.predecessorPackageId,
      ),
    })),
    provisionalPackageIds,
    implausiblePackageIds,
  };
}
