# Scheduling Engine + Timeline View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the real `PlanningDashboardSnapshot` into a calendar-positioned timeline by adding a pure provisional scheduling engine and a `TimelineView` that renders it through the existing `<Gantt/>`, mounted at `/planning/timeline`.

**Architecture:** Two pure, unit-tested modules — `service-graph-model.ts` (id resolution + dependency depths + workstream grouping) and `scheduling-engine.ts` (snapshot + `now` → Gantt-ready `{range, lanes, items, nowMarker}` via timing-region + dependency-stagger placement) — feed a presentational `TimelineView`. Date math uses plain JS `Date`/millisecond arithmetic (no new dependency; `<Gantt/>` does its own date-fns formatting internally).

**Tech Stack:** React 18, TypeScript (strict), Tailwind design tokens, vitest, pnpm@10.4.1. App package name: `eventorch`.

**Spec:** `docs/superpowers/specs/2026-05-31-scheduling-engine-timeline-design.md`

---

## File Structure

All paths under `apps/eventorch-app/`.

- Create `src/modules/events/_views/planning/service-graph-model.ts` — pure: id lookup, edge resolution, depths, workstream grouping (narrow structural input types so it's trivially testable).
- Create `src/modules/events/_views/planning/service-graph-model.test.ts`
- Create `src/modules/events/_views/planning/scheduling-engine.ts` — pure: `buildSchedule(input, now)`.
- Create `src/modules/events/_views/planning/scheduling-engine.test.ts`
- Create `src/modules/events/_views/planning/timeline-view.tsx` — `TimelineView` (React/data).
- Modify `src/modules/events/index.ts` — export `TimelineView`.
- Create `app/(dashboard)/events/[eventId]/planning/timeline/page.tsx` — route.
- Modify `src/modules/events/_views/dashboards/dependencies-dashboard.tsx` — add a Timeline nav link.

Commands run from repo root `/home/kingsley/Documents/projects/Freelance/APP-001/client`.

---

## Task 1: `service-graph-model.ts` (pure) — id resolution, depths, grouping (TDD)

**Files:**

- Create: `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.ts`
- Test: `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.test.ts`

- [ ] **Step 1: Write the failing test**

Create `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  buildServiceLookup,
  computeDepths,
  groupByWorkstream,
  resolveServiceEdges,
  type DependencyEdgeFields,
  type ServiceIdFields,
} from "./service-graph-model";

const svc = (
  id: string,
  serviceCode: string | null = null,
  label = id,
): ServiceIdFields => ({
  id,
  serviceCode,
  label,
});

describe("buildServiceLookup", () => {
  it("maps id, serviceCode and label to the canonical id", () => {
    const lookup = buildServiceLookup([svc("uuid-1", "SVC-001", "Venue")]);
    expect(lookup.get("uuid-1")).toBe("uuid-1");
    expect(lookup.get("SVC-001")).toBe("uuid-1");
    expect(lookup.get("Venue")).toBe("uuid-1");
  });
});

describe("resolveServiceEdges", () => {
  const services = [svc("u1", "SVC-1"), svc("u2", "SVC-2")];
  const edge = (over: Partial<DependencyEdgeFields>): DependencyEdgeFields => ({
    id: "e",
    fromId: null,
    fromNode: "",
    toId: null,
    toNode: "",
    criticality: "MEDIUM",
    ...over,
  });

  it("resolves by id fields", () => {
    const out = resolveServiceEdges(services, [
      edge({ fromId: "u1", toId: "u2" }),
    ]);
    expect(out).toEqual([
      { id: "e", source: "u1", target: "u2", criticality: "MEDIUM" },
    ]);
  });

  it("resolves by node code/label when ids absent", () => {
    const out = resolveServiceEdges(services, [
      edge({ fromNode: "SVC-1", toNode: "SVC-2" }),
    ]);
    expect(out[0]).toMatchObject({ source: "u1", target: "u2" });
  });

  it("drops self-edges and unresolved edges", () => {
    const out = resolveServiceEdges(services, [
      edge({ fromId: "u1", toId: "u1" }),
      edge({ fromId: "u1", toId: "nope" }),
    ]);
    expect(out).toHaveLength(0);
  });
});

describe("computeDepths", () => {
  it("assigns increasing depth along a chain", () => {
    const depths = computeDepths(
      ["a", "b", "c"],
      [
        { source: "a", target: "b" },
        { source: "b", target: "c" },
      ],
    );
    expect(depths.get("a")).toBe(0);
    expect(depths.get("b")).toBe(1);
    expect(depths.get("c")).toBe(2);
  });

  it("takes the longest path for a diamond", () => {
    const depths = computeDepths(
      ["a", "b", "c", "d"],
      [
        { source: "a", target: "b" },
        { source: "a", target: "c" },
        { source: "b", target: "d" },
        { source: "c", target: "d" },
      ],
    );
    expect(depths.get("d")).toBe(2);
  });

  it("terminates on a cycle (guarded)", () => {
    const depths = computeDepths(
      ["a", "b"],
      [
        { source: "a", target: "b" },
        { source: "b", target: "a" },
      ],
    );
    expect(depths.size).toBe(2); // does not hang
  });
});

describe("groupByWorkstream", () => {
  const ws = (id: string, code: string | null, name: string) => ({
    id,
    code,
    name,
    ownerRole: null,
    progressPercent: 50,
  });

  it("matches services by workstream id or code, and buckets orphans", () => {
    const groups = groupByWorkstream(
      [
        { id: "s1", workstreamId: "ws1" },
        { id: "s2", workstreamId: "WS-2" }, // matches ws2 by code
        { id: "s3", workstreamId: null }, // orphan
      ],
      [ws("ws1", "WS-1", "Venue"), ws("ws2", "WS-2", "AV")],
    );
    expect(groups.find((g) => g.id === "ws1")?.serviceIds).toEqual(["s1"]);
    expect(groups.find((g) => g.id === "ws2")?.serviceIds).toEqual(["s2"]);
    const unassigned = groups.find((g) => g.id === "__unassigned__");
    expect(unassigned?.serviceIds).toEqual(["s3"]);
    expect(unassigned?.name).toBe("Unassigned");
  });

  it("omits workstreams with no services and omits unassigned when none", () => {
    const groups = groupByWorkstream(
      [{ id: "s1", workstreamId: "ws1" }],
      [ws("ws1", null, "Venue"), ws("ws2", null, "Empty")],
    );
    expect(groups.map((g) => g.id)).toEqual(["ws1"]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter eventorch test`
Expected: FAIL — `service-graph-model.ts` does not exist.

- [ ] **Step 3: Implement the module**

Create `apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.ts`:

```ts
/**
 * Pure graph/model helpers shared by the timeline scheduling engine. These mirror
 * the resolution + depth logic currently embedded in planning-graph.tsx; that file
 * has in-flight changes, so the logic is reimplemented here for now. Converging the
 * graph onto this module is a tracked follow-up.
 */

export interface ServiceIdFields {
  readonly id: string;
  readonly serviceCode: string | null;
  readonly label: string;
}

export interface ServiceLaneFields {
  readonly id: string;
  readonly workstreamId: string | null;
}

export interface DependencyEdgeFields {
  readonly id: string;
  readonly fromId: string | null;
  readonly fromNode: string;
  readonly toId: string | null;
  readonly toNode: string;
  readonly criticality: string;
}

export interface WorkstreamFields {
  readonly id: string;
  readonly code: string | null;
  readonly name: string;
  readonly ownerRole: string | null;
  readonly progressPercent: number | null;
}

export interface ResolvedEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
  readonly criticality: string;
}

export interface WorkstreamGroup {
  readonly id: string;
  readonly name: string;
  readonly ownerRole: string | null;
  readonly progress: number | null;
  readonly serviceIds: readonly string[];
}

export const UNASSIGNED_LANE_ID = "__unassigned__";

/** Maps every id form a backend link might use (uuid, serviceCode, label) to the canonical id. */
export function buildServiceLookup(
  services: readonly ServiceIdFields[],
): Map<string, string> {
  const lookup = new Map<string, string>();
  services.forEach((service) => {
    lookup.set(service.id, service.id);
    if (service.serviceCode) lookup.set(service.serviceCode, service.id);
    if (service.label) lookup.set(service.label, service.id);
  });
  return lookup;
}

/** Resolves dependency edges to canonical service ids; drops unresolved and self edges. */
export function resolveServiceEdges(
  services: readonly ServiceIdFields[],
  edges: readonly DependencyEdgeFields[],
): ResolvedEdge[] {
  const lookup = buildServiceLookup(services);
  const resolve = (
    idCandidate: string | null,
    nodeCandidate: string | null,
  ): string | null => {
    if (idCandidate && lookup.has(idCandidate)) return lookup.get(idCandidate)!;
    if (nodeCandidate && lookup.has(nodeCandidate))
      return lookup.get(nodeCandidate)!;
    return null;
  };
  return edges
    .map((edge): ResolvedEdge | null => {
      const source = resolve(edge.fromId, edge.fromNode);
      const target = resolve(edge.toId, edge.toNode);
      if (!source || !target || source === target) return null;
      return { id: edge.id, source, target, criticality: edge.criticality };
    })
    .filter((edge): edge is ResolvedEdge => edge !== null);
}

/** Longest-incoming-path depth per service, guarded against cycles. */
export function computeDepths(
  serviceIds: readonly string[],
  edges: readonly { readonly source: string; readonly target: string }[],
): Map<string, number> {
  const depth = new Map<string, number>();
  serviceIds.forEach((id) => depth.set(id, 0));
  const incoming = new Map<string, string[]>();
  edges.forEach((edge) => {
    const list = incoming.get(edge.target) ?? [];
    list.push(edge.source);
    incoming.set(edge.target, list);
  });
  let changed = true;
  let guard = 0;
  while (changed && guard < serviceIds.length + 1) {
    changed = false;
    serviceIds.forEach((id) => {
      const upstreams = incoming.get(id) ?? [];
      if (upstreams.length === 0) return;
      const next = Math.max(...upstreams.map((u) => (depth.get(u) ?? 0) + 1));
      if (next > (depth.get(id) ?? 0)) {
        depth.set(id, next);
        changed = true;
      }
    });
    guard += 1;
  }
  return depth;
}

/** Groups services into workstream lanes (matching by workstream id OR code), orphans → Unassigned. */
export function groupByWorkstream(
  services: readonly ServiceLaneFields[],
  workstreams: readonly WorkstreamFields[],
): WorkstreamGroup[] {
  const workstreamKeys = new Set<string>();
  workstreams.forEach((ws) => {
    workstreamKeys.add(ws.id);
    if (ws.code) workstreamKeys.add(ws.code);
  });
  const matches = (
    service: ServiceLaneFields,
    ws: WorkstreamFields,
  ): boolean => {
    if (!service.workstreamId) return false;
    return (
      service.workstreamId === ws.id ||
      (ws.code !== null && service.workstreamId === ws.code)
    );
  };

  const groups: WorkstreamGroup[] = workstreams
    .map((ws) => ({
      id: ws.id,
      name: ws.name,
      ownerRole: ws.ownerRole,
      progress: ws.progressPercent,
      serviceIds: services
        .filter((service) => matches(service, ws))
        .map((service) => service.id),
    }))
    .filter((group) => group.serviceIds.length > 0);

  const orphans = services.filter(
    (service) =>
      !service.workstreamId || !workstreamKeys.has(service.workstreamId),
  );
  if (orphans.length > 0) {
    groups.push({
      id: UNASSIGNED_LANE_ID,
      name: "Unassigned",
      ownerRole: null,
      progress: null,
      serviceIds: orphans.map((service) => service.id),
    });
  }
  return groups;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter eventorch test`
Expected: PASS — all `service-graph-model.test.ts` cases green.

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter eventorch typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.ts apps/eventorch-app/src/modules/events/_views/planning/service-graph-model.test.ts
git commit -m "feat(events): add pure service-graph model helpers for scheduling"
```

Only stage these two files (the working tree has unrelated pre-existing changes — leave them).

---

## Task 2: `scheduling-engine.ts` (pure) — provisional snapshot → Gantt data (TDD)

**Files:**

- Create: `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.ts`
- Test: `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.test.ts`

**Depends on:** Task 1.

- [ ] **Step 1: Write the failing test**

Create `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import {
  buildSchedule,
  type ScheduleInput,
  type SchedulableService,
} from "./scheduling-engine";

const DAY = 24 * 60 * 60 * 1000;

const service = (
  over: Partial<SchedulableService> & Pick<SchedulableService, "id">,
): SchedulableService => ({
  serviceCode: null,
  label: over.id,
  status: "IDENTIFIED",
  timing: "PRE_EVENT",
  workstreamId: "ws1",
  riskIds: [],
  readiness: null,
  ...over,
});

const ws1 = {
  id: "ws1",
  code: "WS-1",
  name: "Venue",
  ownerRole: "Ops",
  progressPercent: 40,
};

const input = (over: Partial<ScheduleInput> = {}): ScheduleInput => ({
  overview: { startDate: "2026-06-15", endDate: "2026-06-16" },
  workstreams: [ws1],
  serviceGraph: { nodes: [service({ id: "s1" })] },
  dependencyGraph: { edges: [] },
  ...over,
});

const NOW = new Date(2026, 5, 1);

describe("buildSchedule", () => {
  it("returns null when the event has no start date", () => {
    expect(
      buildSchedule(
        input({ overview: { startDate: null, endDate: null } }),
        NOW,
      ),
    ).toBeNull();
  });

  it("anchors the range to pre/post windows around the event", () => {
    const schedule = buildSchedule(input(), NOW)!;
    const eventStart = new Date(2026, 5, 15).getTime();
    const eventEnd = new Date(2026, 5, 16).getTime();
    expect(schedule.range.start.getTime()).toBe(eventStart - 30 * DAY);
    expect(schedule.range.end.getTime()).toBe(eventEnd + 14 * DAY);
  });

  it("passes the injected now through as the marker", () => {
    expect(buildSchedule(input(), NOW)!.nowMarker).toBe(NOW);
  });

  it("places a PRE_EVENT depth-0 service at the start of the pre-event region", () => {
    const schedule = buildSchedule(input(), NOW)!;
    const item = schedule.items.find((i) => i.id === "s1")!;
    expect(item.start.getTime()).toBe(schedule.range.start.getTime());
  });

  it("staggers a dependent service later than its prerequisite", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: { nodes: [service({ id: "s1" }), service({ id: "s2" })] },
        dependencyGraph: {
          edges: [
            {
              id: "e",
              fromId: "s1",
              fromNode: "s1",
              toId: "s2",
              toNode: "s2",
              criticality: "HIGH",
            },
          ],
        },
      }),
      NOW,
    )!;
    const a = schedule.items.find((i) => i.id === "s1")!;
    const b = schedule.items.find((i) => i.id === "s2")!;
    expect(b.start.getTime()).toBeGreaterThan(a.start.getTime());
  });

  it("places an EVENT_DAY service within the event window", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: { nodes: [service({ id: "s1", timing: "EVENT_DAY" })] },
      }),
      NOW,
    )!;
    const item = schedule.items.find((i) => i.id === "s1")!;
    expect(item.start.getTime()).toBeGreaterThanOrEqual(
      new Date(2026, 5, 15).getTime(),
    );
    expect(item.end.getTime()).toBeLessThanOrEqual(
      new Date(2026, 5, 16).getTime(),
    );
  });

  it("derives tone from readiness, risk, and status", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "blocked", readiness: { planning: "BLOCKED" } }),
            service({ id: "risky", riskIds: ["r1"] }),
            service({ id: "scoped", status: "SCOPED" }),
            service({ id: "plain" }),
          ],
        },
      }),
      NOW,
    )!;
    const toneOf = (id: string) =>
      schedule.items.find((i) => i.id === id)!.tone;
    expect(toneOf("blocked")).toBe("risk");
    expect(toneOf("risky")).toBe("warn");
    expect(toneOf("scoped")).toBe("ok");
    expect(toneOf("plain")).toBe("neutral");
  });

  it("alternates rows for same-lane, same-depth services", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: { nodes: [service({ id: "s1" }), service({ id: "s2" })] },
      }),
      NOW,
    )!;
    const rows = ["s1", "s2"].map(
      (id) => schedule.items.find((i) => i.id === id)!.row,
    );
    expect(rows).toEqual([0, 1]);
  });

  it("builds one lane per populated workstream", () => {
    const schedule = buildSchedule(input(), NOW)!;
    expect(schedule.lanes.map((l) => l.id)).toEqual(["ws1"]);
    expect(schedule.lanes[0]).toMatchObject({ label: "Venue", progress: 40 });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter eventorch test`
Expected: FAIL — `scheduling-engine.ts` does not exist.

- [ ] **Step 3: Implement the engine**

Create `apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.ts`:

```ts
import type {
  GanttItem,
  GanttLane,
  GanttRange,
  GanttTone,
} from "@eventorch/ui/lib/gantt";

import type {
  ServiceRequirementStatus,
  ServiceTiming,
} from "../../types/corporate-planning";
import {
  computeDepths,
  groupByWorkstream,
  resolveServiceEdges,
  UNASSIGNED_LANE_ID,
  type DependencyEdgeFields,
  type WorkstreamFields,
} from "./service-graph-model";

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
const LANE_ACCENTS = [
  "bg-ok",
  "bg-accent",
  "bg-info",
  "bg-[var(--stream-copper)]",
  "bg-risk",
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
  readonly workstreamId: string | null;
  readonly riskIds: readonly string[];
  readonly readiness: { readonly planning: string | null } | null;
}

/** Structural input — PlanningDashboardSnapshot satisfies this, so the snapshot flows in directly. */
export interface ScheduleInput {
  readonly overview: {
    readonly startDate: string | null;
    readonly endDate: string | null;
  };
  readonly workstreams: readonly WorkstreamFields[];
  readonly serviceGraph: { readonly nodes: readonly SchedulableService[] };
  readonly dependencyGraph: { readonly edges: readonly DependencyEdgeFields[] };
}

export interface Schedule {
  readonly range: GanttRange;
  readonly lanes: GanttLane[];
  readonly items: GanttItem[];
  readonly nowMarker: Date;
}

function parseEventDate(value: string | null): Date | null {
  if (!value) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    return new Date(
      Number(dateOnly[1]),
      Number(dateOnly[2]) - 1,
      Number(dateOnly[3]),
    );
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(Math.max(value, lo), hi);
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
  const groups = groupByWorkstream(services, input.workstreams);

  const lanes: GanttLane[] = groups.map((group, index) => ({
    id: group.id,
    label: group.name,
    accent:
      group.id === UNASSIGNED_LANE_ID
        ? "bg-ink-3"
        : LANE_ACCENTS[index % LANE_ACCENTS.length],
    meta: `${group.serviceIds.length} service${group.serviceIds.length === 1 ? "" : "s"}`,
    progress: group.progress ?? undefined,
  }));

  const laneOf = new Map<string, string>();
  groups.forEach((group) =>
    group.serviceIds.forEach((id) => laneOf.set(id, group.id)),
  );

  const edges = resolveServiceEdges(services, input.dependencyGraph.edges);
  const depths = computeDepths(
    services.map((service) => service.id),
    edges,
  );

  const rowCounter = new Map<string, number>();
  const items: GanttItem[] = services.map((service) => {
    const depth = depths.get(service.id) ?? 0;
    const [regionStart, regionEnd] = regionFor(
      service.timing,
      eventStart,
      eventEnd,
      range,
    );
    const startMs = clamp(
      regionStart + depth * STAGGER_DAYS * DAY_MS,
      regionStart,
      regionEnd,
    );
    const durationDays =
      BUCKET_DURATION_DAYS[service.timing] ?? BUCKET_DURATION_DAYS.PRE_EVENT;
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
      row: rowIndex % 2,
    };
  });

  return { range, lanes, items, nowMarker: now };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter eventorch test`
Expected: PASS — all `scheduling-engine.test.ts` cases green (plus Task 1's still green).

- [ ] **Step 5: Typecheck**

Run: `pnpm --filter eventorch typecheck`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.ts apps/eventorch-app/src/modules/events/_views/planning/scheduling-engine.test.ts
git commit -m "feat(events): add provisional scheduling engine"
```

Only stage these two files.

---

## Task 3: `TimelineView` + route + barrel export

**Files:**

- Create: `apps/eventorch-app/src/modules/events/_views/planning/timeline-view.tsx`
- Modify: `apps/eventorch-app/src/modules/events/index.ts`
- Create: `apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/timeline/page.tsx`

No unit test (React/data wiring; logic is covered by Tasks 1–2). Verified by typecheck/lint + visual check.

- [ ] **Step 1: Implement the view**

Create `apps/eventorch-app/src/modules/events/_views/planning/timeline-view.tsx`:

```tsx
"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo } from "react";

import { usePlanningDashboardSnapshotByEvent } from "../../hooks/use-corporate-plan";
import { buildSchedule } from "./scheduling-engine";

interface TimelineViewProperties {
  readonly mode: "planning" | "coordination";
}

export function TimelineView({ mode }: TimelineViewProperties) {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;

  const schedule = useMemo(
    () => (snapshot ? buildSchedule(snapshot, new Date()) : null),
    [snapshot],
  );

  const eyebrow =
    mode === "planning" ? "04 - Schedule" : "Coordination - Schedule";
  const serviceCount = snapshot?.serviceGraph.nodes.length ?? 0;

  return (
    <main className="flex h-svh flex-col overflow-hidden bg-paper text-ink md:h-screen">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-rule bg-eo-card px-6 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button asChild size="sm" variant="outline">
            <Link href={`/events/${eventId}/planning`}>
              <Icon name="ArrowLeft" size={14} />
              Planning
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
              {eyebrow}
            </div>
            <h1 className="truncate font-serif text-[18px] font-medium tracking-[-0.01em] text-ink">
              {snapshot?.overview.eventName ?? "Planning timeline"}
            </h1>
          </div>
        </div>
        {snapshot ? (
          <Badge variant="outline">{serviceCount} services</Badge>
        ) : null}
      </header>

      <div className="min-h-0 flex-1 overflow-auto p-6">
        {snapshotQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-[420px] w-full rounded-lg" />
          </div>
        ) : snapshotQuery.isError || !snapshot ? (
          <TimelinePanel
            title="Planning snapshot unavailable"
            body="The planning snapshot could not be loaded. The plan may not be generated yet."
            href={`/events/${eventId}/planning`}
          />
        ) : serviceCount === 0 ? (
          <TimelinePanel
            title="No services to schedule yet"
            body="Generate or add services to this plan before viewing the timeline."
            href={`/events/${eventId}/planning`}
          />
        ) : schedule === null ? (
          <TimelinePanel
            title="Event dates not set"
            body="Set the event start and end dates to position services on the calendar."
            href={`/events/${eventId}/planning`}
          />
        ) : (
          <Gantt
            range={schedule.range}
            lanes={schedule.lanes}
            items={schedule.items}
            nowMarker={schedule.nowMarker}
            granularity="day"
          />
        )}
      </div>
    </main>
  );
}

function TimelinePanel({
  title,
  body,
  href,
}: {
  readonly title: string;
  readonly body: string;
  readonly href: string;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start gap-3 rounded-lg border border-dashed border-rule bg-eo-card p-6">
      <h2 className="font-serif text-[18px] font-medium text-ink">{title}</h2>
      <p className="text-[13px] text-ink-4">{body}</p>
      <Button asChild variant="outline">
        <Link href={href}>Back to planning</Link>
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Export from the events module barrel**

In `apps/eventorch-app/src/modules/events/index.ts`, add this line directly after the existing `export { GraphView } from "./_views/planning/graph-view";` line:

```ts
export { TimelineView } from "./_views/planning/timeline-view";
```

- [ ] **Step 3: Create the route**

Create `apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/timeline/page.tsx`:

```tsx
"use client";

import { TimelineView } from "@/modules/events";

export default function PlanningTimelinePage() {
  return <TimelineView mode="planning" />;
}
```

- [ ] **Step 4: Typecheck and lint the app**

Run: `pnpm --filter eventorch typecheck && pnpm --filter eventorch lint`
Expected: typecheck PASS. Lint: no NEW warnings from the added files. (A pre-existing unused-var warning in `src/lib/react-query/query-provider.tsx` may still appear — it is unrelated to this task; do not fix it here. Confirm no warning references the new timeline files.)

If `Skeleton` or `Badge` is not exported at the stated path, find the correct import by checking another view that uses it (e.g. `planning-graph.tsx` imports `Skeleton` from `@eventorch/ui/components/skeleton`) and adjust; report any change.

- [ ] **Step 5: Run tests (ensure no regression)**

Run: `pnpm --filter eventorch test`
Expected: PASS — Task 1 + Task 2 tests still green.

- [ ] **Step 6: Commit**

```bash
git add apps/eventorch-app/src/modules/events/_views/planning/timeline-view.tsx apps/eventorch-app/src/modules/events/index.ts "apps/eventorch-app/app/(dashboard)/events/[eventId]/planning/timeline/page.tsx"
git commit -m "feat(events): add planning timeline view and route"
```

Only stage these three files.

---

## Task 4: Add a Timeline nav link

**Files:**

- Modify: `apps/eventorch-app/src/modules/events/_views/dashboards/dependencies-dashboard.tsx`

The dependencies dashboard already holds the only planning sub-view link ("Open full screen" → graph). Add a sibling "Timeline" link beside it so the new view is discoverable.

- [ ] **Step 1: Add the link**

In `apps/eventorch-app/src/modules/events/_views/dashboards/dependencies-dashboard.tsx`, replace this block (the existing single graph link, currently around lines 33–41):

```tsx
{
  eventId ? (
    <Link
      className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160"
      href={`/events/${eventId}/planning/graph`}
    >
      <Icon name="Diagram" size={12} />
      Open full screen
    </Link>
  ) : null;
}
```

with:

```tsx
{
  eventId ? (
    <div className="flex items-center gap-2">
      <Link
        className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160"
        href={`/events/${eventId}/planning/timeline`}
      >
        <Icon name="Calendar" size={12} />
        Timeline
      </Link>
      <Link
        className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160"
        href={`/events/${eventId}/planning/graph`}
      >
        <Icon name="Diagram" size={12} />
        Open full screen
      </Link>
    </div>
  ) : null;
}
```

- [ ] **Step 2: Typecheck and lint**

Run: `pnpm --filter eventorch typecheck && pnpm --filter eventorch lint`
Expected: typecheck PASS; no new lint warnings. (If `Icon name="Calendar"` is not a valid icon name in this set, pick an existing time/calendar icon by checking `@eventorch/ui/lib/icons` — the programme dashboard already uses `name="Calendar"`, so it is valid — and report any change.)

- [ ] **Step 3: Visual verification**

Run the app, open `/events/<id>/planning` → the dependencies view, click **Timeline**. Confirm it routes to `/planning/timeline` and renders: workstream lanes, cascading bars by timing/depth, today's now-marker, weekend shading. Also confirm the empty states by checking an event with no dates / no services if available.

- [ ] **Step 4: Commit**

```bash
git add apps/eventorch-app/src/modules/events/_views/dashboards/dependencies-dashboard.tsx
git commit -m "feat(events): link to the planning timeline from dependencies view"
```

---

## Self-Review Notes

- **Spec coverage:** `service-graph-model` (Task 1) ← spec Unit 1; `scheduling-engine` with timing-region + depth-stagger + tone + provisional constants + null-date handling (Task 2) ← spec Unit 2; `TimelineView` phase-mode + states + route + barrel (Task 3) ← spec Unit 3; nav link (Task 4) ← spec "discoverability". Testing requirements ← Task 1/2 unit tests + Task 3/4 typecheck/lint/visual. Out-of-scope items are not built.
- **Type consistency:** `ServiceIdFields`/`ServiceLaneFields`/`DependencyEdgeFields`/`WorkstreamFields`/`ResolvedEdge`/`WorkstreamGroup`/`UNASSIGNED_LANE_ID` defined in Task 1 and imported unchanged in Task 2. `SchedulableService`/`ScheduleInput`/`Schedule` defined in Task 2 and consumed by Task 3. `buildSchedule(input, now)` signature consistent across engine, its test, and `TimelineView`. `GanttRange`/`GanttLane`/`GanttItem`/`GanttTone` imported from `@eventorch/ui/lib/gantt` (built in the prior feature). `PlanningDashboardSnapshot` is structurally assignable to `ScheduleInput` (overview/workstreams/serviceGraph/dependencyGraph fields all present with compatible types).
- **No placeholders:** every code step contains complete, copy-pasteable content.
- **Provisional limitations** (dense-lane overlap, heuristic durations) are documented in the engine via the constants comment and the spec; not hidden.
