import { describe, expect, it } from "vitest";
import {
  axisTicks,
  barGeometry,
  clampFraction,
  fractionForDate,
} from "../gantt-scale";
import type { GanttItem, GanttRange } from "../gantt-types";

// Local-time construction (month is 0-indexed) to avoid timezone drift in CI.
const range: GanttRange = {
  start: new Date(2026, 5, 1), // 2026-06-01
  end: new Date(2026, 5, 11), // 2026-06-11 → 10-day span
};

describe("clampFraction", () => {
  it("clamps below 0", () => expect(clampFraction(-0.5)).toBe(0));
  it("clamps above 1", () => expect(clampFraction(1.5)).toBe(1));
  it("passes through in-range", () => expect(clampFraction(0.25)).toBe(0.25));
  it("treats NaN as 0", () => expect(clampFraction(Number.NaN)).toBe(0));
});

describe("fractionForDate", () => {
  it("returns 0 at range start", () =>
    expect(fractionForDate(range.start, range)).toBe(0));
  it("returns 1 at range end", () =>
    expect(fractionForDate(range.end, range)).toBe(1));
  it("returns 0.5 at midpoint", () =>
    expect(fractionForDate(new Date(2026, 5, 6), range)).toBe(0.5));
  it("clamps dates before the range to 0", () =>
    expect(fractionForDate(new Date(2026, 4, 1), range)).toBe(0));
  it("clamps dates after the range to 1", () =>
    expect(fractionForDate(new Date(2026, 6, 1), range)).toBe(1));
  it("returns 0 for a zero-width range", () =>
    expect(
      fractionForDate(range.start, { start: range.start, end: range.start }),
    ).toBe(0));
  it("returns 0 for an inverted range", () =>
    expect(
      fractionForDate(range.end, { start: range.end, end: range.start }),
    ).toBe(0));
});

describe("barGeometry", () => {
  const item: GanttItem = {
    id: "a",
    laneId: "l",
    label: "A",
    start: new Date(2026, 5, 3),
    end: new Date(2026, 5, 6),
  };
  it("positions the bar by its start fraction", () =>
    expect(barGeometry(item, range).leftPct).toBe(20));
  it("sizes the bar by its duration fraction", () =>
    expect(barGeometry(item, range).widthPct).toBe(30));
  it("never produces negative width for an inverted item", () => {
    const inverted: GanttItem = { ...item, start: item.end, end: item.start };
    expect(barGeometry(inverted, range).widthPct).toBe(0);
  });
});

describe("axisTicks", () => {
  it("produces one tick per day in [start, end) at day granularity", () =>
    expect(axisTicks(range, "day")).toHaveLength(10)); // Jun 1..Jun 10
  it("marks weekends (2026-06-06 is a Saturday)", () => {
    const sat = axisTicks(range, "day").find((t) => t.sublabel === "06");
    expect(sat?.isWeekend).toBe(true);
  });
  it("returns no ticks for an inverted range", () =>
    expect(
      axisTicks({ start: range.end, end: range.start }, "day"),
    ).toHaveLength(0));

  it("produces Monday-anchored week ticks within [start, end)", () => {
    const r = { start: new Date(2026, 5, 1), end: new Date(2026, 5, 29) }; // Mon Jun 1 → Mon Jun 29
    const ticks = axisTicks(r, "week");
    // Weeks start Jun 1, 8, 15, 22 (Jun 29 == end is excluded).
    expect(ticks).toHaveLength(4);
    expect(ticks.every((t) => t.leftPct >= 0 && !t.isWeekend)).toBe(true);
  });

  it("produces month ticks within [start, end), excluding the pre-range month start", () => {
    const r = { start: new Date(2026, 0, 15), end: new Date(2026, 3, 15) }; // Jan 15 → Apr 15
    // Month starts Feb 1, Mar 1, Apr 1 are within range; Jan 1 precedes start and is filtered.
    expect(axisTicks(r, "month")).toHaveLength(3);
  });
});
