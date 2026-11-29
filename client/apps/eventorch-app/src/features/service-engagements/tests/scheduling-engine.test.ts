import { describe, expect, it } from "vitest";

import {
  buildSchedule,
  type SchedulableService,
  type ScheduleInput,
} from "@/features/service-engagements/utilities/scheduling-engine";

const DAY = 24 * 60 * 60 * 1000;

const service = (
  over: Partial<SchedulableService> & Pick<SchedulableService, "id">,
): SchedulableService => ({
  serviceCode: null,
  label: over.id,
  status: "IDENTIFIED",
  timing: "PRE_EVENT",
  capabilityType: "VENUE_AND_PRODUCTION",
  riskIds: [],
  readiness: null,
  durationDays: null,
  finishByOffsetDays: null,
  ...over,
});

const cap1 = {
  capability: "VENUE_AND_PRODUCTION" as const,
  name: "Venue & Production",
  progressPercent: 40,
};

const input = (over: Partial<ScheduleInput> = {}): ScheduleInput => ({
  overview: { startDate: "2026-06-15", endDate: "2026-06-16" },
  capabilities: [cap1],
  serviceGraph: { nodes: [service({ id: "s1" })] },
  dependencyGraph: { edges: [] },
  ...over,
});

const NOW = new Date(2026, 5, 1);
const eventDay = () => new Date(2026, 5, 15);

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
    expect(schedule.range.start.getTime()).toBe(
      new Date(2026, 5, 15).getTime() - 30 * DAY,
    );
    expect(schedule.range.end.getTime()).toBe(
      new Date(2026, 5, 16).getTime() + 14 * DAY,
    );
  });

  it("passes the injected now through as the marker", () => {
    expect(buildSchedule(input(), NOW)!.nowMarker).toBe(NOW);
  });

  it("finishes a service with a finish-by offset by eventDay minus offset", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "s1", durationDays: 5, finishByOffsetDays: 90 }),
          ],
        },
      }),
      NOW,
    )!;
    const item = schedule.items.find((i) => i.id === "s1")!;
    // late finish = eventDay - 90d; with no successors it sits at its deadline
    expect(item.end.getTime()).toBe(eventDay().getTime() - 90 * DAY);
    expect(item.start.getTime()).toBe(
      eventDay().getTime() - 90 * DAY - 5 * DAY,
    );
  });

  it("uses bucket duration fallback when durationDays is null", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: { nodes: [service({ id: "s1", timing: "EVENT_DAY" })] },
      }),
      NOW,
    )!;
    const item = schedule.items.find((i) => i.id === "s1")!;
    // EVENT_DAY bucket duration = 1 day
    expect(item.end.getTime() - item.start.getTime()).toBe(1 * DAY);
  });

  it("orders a dependent service to start at or after its prerequisite finishes", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "a", durationDays: 3, finishByOffsetDays: 20 }),
            service({ id: "b", durationDays: 3, finishByOffsetDays: 5 }),
          ],
        },
        dependencyGraph: {
          edges: [
            {
              id: "e",
              fromId: "a",
              fromNode: "a",
              toId: "b",
              toNode: "b",
              criticality: "HIGH",
            },
          ],
        },
      }),
      NOW,
    )!;
    const a = schedule.items.find((i) => i.id === "a")!;
    const b = schedule.items.find((i) => i.id === "b")!;
    expect(b.start.getTime()).toBeGreaterThanOrEqual(a.end.getTime());
  });

  it("marks the zero-float chain critical and gives slack to off-chain work", () => {
    // a -> b (5d + 5d) exactly fills the 30-day pre-window: a starts at range.start and
    // b finishes at its T-20 deadline, so the chain has zero float and is critical.
    // c is a 1-day task due only at T-5, so it carries plenty of slack (positive float).
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "a", durationDays: 5, finishByOffsetDays: 25 }),
            service({ id: "b", durationDays: 5, finishByOffsetDays: 20 }),
            service({ id: "c", durationDays: 1, finishByOffsetDays: 5 }),
          ],
        },
        dependencyGraph: {
          edges: [
            {
              id: "e",
              fromId: "a",
              fromNode: "a",
              toId: "b",
              toNode: "b",
              criticality: "HIGH",
            },
          ],
        },
      }),
      NOW,
    )!;
    expect(schedule.criticalServiceIds.has("b")).toBe(true);
    expect(schedule.criticalEdgeIds.has("e")).toBe(true);
    const c = schedule.items.find((i) => i.id === "c")!;
    expect(c.floatDays).toBeGreaterThan(0);
    expect(c.critical).toBe(false);
  });

  it("emits negative float for an over-constrained chain", () => {
    // a (10d) must finish before b, but b must finish 2 days after event start window —
    // the chain cannot fit, so float goes negative.
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "a", durationDays: 40, finishByOffsetDays: 5 }),
            service({ id: "b", durationDays: 5, finishByOffsetDays: 1 }),
          ],
        },
        dependencyGraph: {
          edges: [
            {
              id: "e",
              fromId: "a",
              fromNode: "a",
              toId: "b",
              toNode: "b",
              criticality: "HIGH",
            },
          ],
        },
      }),
      NOW,
    )!;
    const a = schedule.items.find((i) => i.id === "a")!;
    expect(a.floatDays).toBeLessThan(0);
  });

  it("ignores back-edges in a cycle without hanging", () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: "a", durationDays: 2 }),
            service({ id: "b", durationDays: 2 }),
          ],
        },
        dependencyGraph: {
          edges: [
            {
              id: "e1",
              fromId: "a",
              fromNode: "a",
              toId: "b",
              toNode: "b",
              criticality: "HIGH",
            },
            {
              id: "e2",
              fromId: "b",
              fromNode: "b",
              toId: "a",
              toNode: "a",
              criticality: "HIGH",
            },
          ],
        },
      }),
      NOW,
    )!;
    expect(schedule.items).toHaveLength(2);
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

  it("builds one lane per populated capability", () => {
    const schedule = buildSchedule(input(), NOW)!;
    expect(schedule.lanes.map((l) => l.id)).toEqual(["VENUE_AND_PRODUCTION"]);
    expect(schedule.lanes[0]).toMatchObject({
      label: "Venue & Production",
      progress: 40,
    });
  });
});
