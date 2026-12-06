import {
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  format,
  isWeekend,
} from "date-fns";
import {
  formatPickerCalendarDate,
  type DateTimeContext,
} from "../../lib/utils/date-time";

import type { GanttGranularity, GanttItem, GanttRange } from "./gantt-types";

export function clampFraction(value: number): number {
  if (Number.isNaN(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function fractionForDate(date: Date, range: GanttRange): number {
  const span = range.end.getTime() - range.start.getTime();
  if (span <= 0) return 0;
  return clampFraction((date.getTime() - range.start.getTime()) / span);
}

export interface BarGeometry {
  readonly leftPct: number;
  readonly widthPct: number;
}

export function barGeometry(item: GanttItem, range: GanttRange): BarGeometry {
  const left = fractionForDate(item.start, range);
  const right = fractionForDate(item.end, range);
  return {
    leftPct: left * 100,
    widthPct: Math.max(0, (right - left) * 100),
  };
}

export interface AxisTick {
  readonly key: string;
  readonly leftPct: number;
  readonly label: string;
  readonly sublabel: string;
  readonly isWeekend: boolean;
}

/**
 * Labels a tick in the viewer's locale once it is known, and otherwise with the
 * locale-neutral pattern the Gantt's own day scale uses, so an axis never
 * renders blank before (or without) a resolved viewer context.
 */
function tickLabel(
  date: Date,
  viewerTime: DateTimeContext | null | undefined,
  options: Intl.DateTimeFormatOptions,
  fallbackPattern: string,
): string {
  return (
    formatPickerCalendarDate(date, viewerTime, options) ??
    format(date, fallbackPattern)
  );
}

export function axisTicks(
  range: GanttRange,
  granularity: GanttGranularity,
  viewerTime?: DateTimeContext | null,
): AxisTick[] {
  if (range.end.getTime() <= range.start.getTime()) return [];
  const interval = { start: range.start, end: range.end };
  // Exclusive end: a tick sits at the start of each cell; the cell at the very
  // end boundary is not drawn (keeps N cells for an N-unit span).
  const within = (date: Date) =>
    date.getTime() >= range.start.getTime() &&
    date.getTime() < range.end.getTime();

  if (granularity === "month") {
    return eachMonthOfInterval(interval)
      .filter(within)
      .map((date) => ({
        key: date.toISOString(),
        leftPct: fractionForDate(date, range) * 100,
        label: tickLabel(date, viewerTime, { month: "short" }, "MMM"),
        sublabel: tickLabel(date, viewerTime, { year: "numeric" }, "yyyy"),
        isWeekend: false,
      }));
  }

  if (granularity === "week") {
    return eachWeekOfInterval(interval, { weekStartsOn: 1 })
      .filter(within)
      .map((date) => ({
        key: date.toISOString(),
        leftPct: fractionForDate(date, range) * 100,
        label: tickLabel(date, viewerTime, { month: "short" }, "MMM"),
        sublabel: tickLabel(date, viewerTime, { day: "2-digit" }, "dd"),
        isWeekend: false,
      }));
  }

  return eachDayOfInterval(interval)
    .filter(within)
    .map((date) => ({
      key: date.toISOString(),
      leftPct: fractionForDate(date, range) * 100,
      label: tickLabel(date, viewerTime, { weekday: "short" }, "EEE"),
      sublabel: tickLabel(date, viewerTime, { day: "2-digit" }, "dd"),
      isWeekend: isWeekend(date),
    }));
}
