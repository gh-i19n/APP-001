import type { GanttItem, GanttLane, GanttRange } from "@eventorch/ui/lib/gantt";
import type {
  DeliveryPackage,
  PackageDependency,
  PackageScheduleWindow,
} from "../../types/coordination-commercial";

const DAY_MS = 86_400_000;
const WINDOW_ORDER: readonly PackageScheduleWindow[] = [
  "PRE_EVENT",
  "EVENT_DAY",
  "POST_EVENT",
];

export interface PackagePlanningModel {
  readonly depthByPackageId: ReadonlyMap<string, number>;
  readonly criticalDependencyIds: ReadonlySet<string>;
  readonly criticalPackageIds: ReadonlySet<string>;
  readonly suggestedDependencies: readonly PackageDependencySuggestion[];
  readonly range: GanttRange;
  readonly lanes: readonly GanttLane[];
  readonly items: readonly GanttItem[];
}

export interface PackageDependencySuggestion {
  readonly id: string;
  readonly predecessorPackageId: string;
  readonly successorPackageId: string;
  readonly reason: string;
  readonly confidence: "HIGH" | "MEDIUM";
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

/** Parses a date-only API value at local midnight so bars do not shift by timezone. */
function parseDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00`) : null;
}

/** Returns the scheduled package duration, with one day as the honest fallback. */
function durationDays(deliveryPackage: DeliveryPackage): number {
  const start = parseDate(deliveryPackage.targetStartDate);
  const end = parseDate(deliveryPackage.targetEndDate);
  if (!start || !end) return 1;
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / DAY_MS) + 1);
}

/** Gives unscheduled packages a stable provisional date based on their event phase. */
function provisionalStart(
  deliveryPackage: DeliveryPackage,
  anchor: Date,
  index: number,
): Date {
  const phaseOffset =
    deliveryPackage.scheduleWindow === "PRE_EVENT"
      ? -21
      : deliveryPackage.scheduleWindow === "POST_EVENT"
        ? 2
        : 0;
  return new Date(anchor.getTime() + (phaseOffset + index * 2) * DAY_MS);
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

/** Uses dates first, then lifecycle phase, to reject suggestions that run backwards. */
function isPlausibleOrder(
  predecessor: DeliveryPackage,
  successor: DeliveryPackage,
): boolean {
  const predecessorStart = parseDate(predecessor.targetStartDate);
  const successorStart = parseDate(successor.targetStartDate);
  if (predecessorStart && successorStart) {
    return predecessorStart.getTime() <= successorStart.getTime();
  }
  return (
    WINDOW_ORDER.indexOf(predecessor.scheduleWindow) <=
    WINDOW_ORDER.indexOf(successor.scheduleWindow)
  );
}

/**
 * Proposes likely blocker edges from event-industry sequencing patterns. These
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
 * active blockers. The longest weighted path is highlighted as the critical
 * chain, giving planners the sequence most likely to move the event date.
 */
export function buildPackagePlanningModel(
  packages: readonly DeliveryPackage[],
  dependencies: readonly PackageDependency[],
  now: Date,
): PackagePlanningModel {
  const packageById = new Map(packages.map((item) => [item.id, item] as const));
  const activeEdges = dependencies.filter(
    (edge) =>
      edge.status === "ACTIVE" &&
      packageById.has(edge.predecessorPackageId) &&
      packageById.has(edge.successorPackageId),
  );
  const incoming = new Map<string, PackageDependency[]>();
  activeEdges.forEach((edge) => {
    incoming.set(edge.successorPackageId, [
      ...(incoming.get(edge.successorPackageId) ?? []),
      edge,
    ]);
  });

  const depthByPackageId = new Map<string, number>();
  const scoreByPackageId = new Map<string, number>();
  const previousEdgeByPackageId = new Map<string, PackageDependency>();
  const visiting = new Set<string>();

  /** Computes graph depth and longest duration-weighted path for one package. */
  function visit(packageId: string): void {
    if (scoreByPackageId.has(packageId) || visiting.has(packageId)) return;
    visiting.add(packageId);
    let bestScore = 0;
    let bestDepth = 0;
    let bestEdge: PackageDependency | undefined;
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
  let cursor = [...scoreByPackageId.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0];
  while (cursor) {
    criticalPackageIds.add(cursor);
    const edge = previousEdgeByPackageId.get(cursor);
    if (!edge) break;
    criticalDependencyIds.add(edge.id);
    cursor = edge.predecessorPackageId;
  }
  if (criticalDependencyIds.size === 0) {
    criticalPackageIds.clear();
  }

  const datedStarts = packages
    .map((item) => parseDate(item.targetStartDate))
    .filter((date): date is Date => date !== null);
  const anchor =
    datedStarts.sort((a, b) => a.getTime() - b.getTime())[0] ?? now;
  const scheduled = packages.map((item, index) => {
    const start =
      parseDate(item.targetStartDate) ?? provisionalStart(item, anchor, index);
    const end =
      parseDate(item.targetEndDate) ??
      new Date(start.getTime() + durationDays(item) * DAY_MS);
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
    suggestedDependencies: suggestDependencies(packages, dependencies),
    range: {
      start: new Date(rangeStart.getTime() - 2 * DAY_MS),
      end: new Date(rangeEnd.getTime() + 2 * DAY_MS),
    },
    lanes: WINDOW_ORDER.map((window) => ({
      id: window,
      label:
        window === "PRE_EVENT"
          ? "Before event"
          : window === "EVENT_DAY"
            ? "Event day"
            : "After event",
    })),
    items: scheduled.map(({ item, start, end }) => ({
      id: item.id,
      laneId: item.scheduleWindow,
      start,
      end,
      label: item.name,
      progress:
        item.lifecycleStatus === "ACCEPTED"
          ? 100
          : item.lifecycleStatus === "DELIVERED"
            ? 80
            : 25,
      tone:
        item.health === "BLOCKED"
          ? "risk"
          : item.health === "AT_RISK"
            ? "warn"
            : "ok",
      critical: criticalPackageIds.has(item.id),
      dependencyIds: (incoming.get(item.id) ?? []).map(
        (edge) => edge.predecessorPackageId,
      ),
    })),
  };
}
