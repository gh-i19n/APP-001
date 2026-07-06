# Gantt Component Extraction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract the hand-rolled programme Gantt into a generic, presentational `@eventorch/ui/lib/gantt` component and rewire the programme dashboard to consume it, preserving the exact current visual.

**Architecture:** A fully presentational `<Gantt/>` takes abstract `lanes[]` + `items[]` positioned by real `Date`s (no domain types, no data fetching). The only logic — date→position math — lives in a pure, unit-tested `gantt-scale.ts`. The app maps its data → props at the call site. Drag is an API seam (`onItemMove`) only; not implemented.

**Tech Stack:** React 18, TypeScript (strict), Tailwind (project design tokens), `date-fns` v4, vitest, pnpm@10.4.1 workspaces.

**Spec:** `docs/superpowers/specs/2026-05-31-gantt-component-extraction-design.md`

---

## File Structure

- Create `packages/ui/src/lib/gantt/gantt-types.ts` — prop + data type definitions.
- Create `packages/ui/src/lib/gantt/gantt-scale.ts` — pure date→position math (no React).
- Create `packages/ui/src/lib/gantt/gantt-scale.test.ts` — vitest unit tests for the math.
- Create `packages/ui/src/lib/gantt/gantt.tsx` — the presentational component.
- Create `packages/ui/src/lib/gantt/index.ts` — barrel (matches `lib/dashboard/index.ts`).
- Modify `apps/eventorch-app/src/modules/events/_views/dashboards/programme-dashboard.tsx` — consume `<Gantt/>`; delete inline Gantt markup.

Commands run from repo root `/home/kingsley/Documents/projects/Freelance/APP-001/client`.

---

## Task 1: Types + pure scale math (TDD)

**Files:**
- Create: `packages/ui/src/lib/gantt/gantt-types.ts`
- Create: `packages/ui/src/lib/gantt/gantt-scale.ts`
- Test: `packages/ui/src/lib/gantt/gantt-scale.test.ts`

- [ ] **Step 1: Write the type definitions**

Create `packages/ui/src/lib/gantt/gantt-types.ts`:

```ts
import type { ReactNode } from 'react';

export type GanttTone = 'ok' | 'warn' | 'risk' | 'info' | 'accent' | 'neutral';

export type GanttGranularity = 'day' | 'week' | 'month';

export interface GanttRange {
  readonly start: Date;
  readonly end: Date;
}

export interface GanttLane {
  readonly id: string;
  readonly label: string;
  /** Tailwind background class for the lane dot (e.g. "bg-ok"). */
  readonly accent?: string;
  readonly meta?: ReactNode;
  readonly progress?: number;
}

export interface GanttItem {
  readonly id: string;
  readonly laneId: string;
  readonly start: Date;
  readonly end: Date;
  readonly label: string;
  readonly tone?: GanttTone;
  /** Vertical stacking row within the lane. 0 (default) or 1. */
  readonly row?: number;
}

export interface GanttMilestone {
  readonly id: string;
  readonly date: Date;
  readonly label: string;
  readonly tone?: GanttTone;
}

export interface GanttProps {
  readonly range: GanttRange;
  readonly lanes: readonly GanttLane[];
  readonly items: readonly GanttItem[];
  readonly milestones?: readonly GanttMilestone[];
  readonly nowMarker?: Date;
  readonly granularity?: GanttGranularity;
  readonly selectedItemId?: string | null;
  readonly onItemClick?: (item: GanttItem) => void;
  readonly onLaneClick?: (lane: GanttLane) => void;
  /** API seam for future drag-to-reschedule. NOT implemented this pass. */
  readonly onItemMove?: (itemId: string, next: GanttRange) => void;
  readonly laneWidth?: number;
  readonly rowHeight?: number;
  readonly emptyState?: ReactNode;
  readonly className?: string;
}
```

- [ ] **Step 2: Write the failing test**

Create `packages/ui/src/lib/gantt/gantt-scale.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { axisTicks, barGeometry, clampFraction, fractionForDate } from './gantt-scale';
import type { GanttItem, GanttRange } from './gantt-types';

// Local-time construction (month is 0-indexed) to avoid timezone drift in CI.
const range: GanttRange = {
  start: new Date(2026, 5, 1), // 2026-06-01
  end: new Date(2026, 5, 11), // 2026-06-11 → 10-day span
};

describe('clampFraction', () => {
  it('clamps below 0', () => expect(clampFraction(-0.5)).toBe(0));
  it('clamps above 1', () => expect(clampFraction(1.5)).toBe(1));
  it('passes through in-range', () => expect(clampFraction(0.25)).toBe(0.25));
  it('treats NaN as 0', () => expect(clampFraction(Number.NaN)).toBe(0));
});

describe('fractionForDate', () => {
  it('returns 0 at range start', () => expect(fractionForDate(range.start, range)).toBe(0));
  it('returns 1 at range end', () => expect(fractionForDate(range.end, range)).toBe(1));
  it('returns 0.5 at midpoint', () =>
    expect(fractionForDate(new Date(2026, 5, 6), range)).toBeCloseTo(0.5));
  it('clamps dates before the range to 0', () =>
    expect(fractionForDate(new Date(2026, 4, 1), range)).toBe(0));
  it('clamps dates after the range to 1', () =>
    expect(fractionForDate(new Date(2026, 6, 1), range)).toBe(1));
  it('returns 0 for a zero-width range', () =>
    expect(fractionForDate(range.start, { start: range.start, end: range.start })).toBe(0));
  it('returns 0 for an inverted range', () =>
    expect(fractionForDate(range.end, { start: range.end, end: range.start })).toBe(0));
});

describe('barGeometry', () => {
  const item: GanttItem = {
    id: 'a',
    laneId: 'l',
    label: 'A',
    start: new Date(2026, 5, 3),
    end: new Date(2026, 5, 6),
  };
  it('positions the bar by its start fraction', () =>
    expect(barGeometry(item, range).leftPct).toBeCloseTo(20));
  it('sizes the bar by its duration fraction', () =>
    expect(barGeometry(item, range).widthPct).toBeCloseTo(30));
  it('never produces negative width for an inverted item', () => {
    const inverted: GanttItem = { ...item, start: item.end, end: item.start };
    expect(barGeometry(inverted, range).widthPct).toBe(0);
  });
});

describe('axisTicks', () => {
  it('produces one tick per day in [start, end) at day granularity', () =>
    expect(axisTicks(range, 'day')).toHaveLength(10)); // Jun 1..Jun 10
  it('marks weekends (2026-06-06 is a Saturday)', () => {
    const sat = axisTicks(range, 'day').find((t) => t.sublabel === '06');
    expect(sat?.isWeekend).toBe(true);
  });
  it('returns no ticks for an inverted range', () =>
    expect(axisTicks({ start: range.end, end: range.start }, 'day')).toHaveLength(0));
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm --filter @eventorch/ui test`
Expected: FAIL — `gantt-scale.ts` does not exist / cannot resolve `axisTicks`, `barGeometry`, etc.

- [ ] **Step 4: Implement the scale module**

Create `packages/ui/src/lib/gantt/gantt-scale.ts`:

```ts
import {
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  format,
  isWeekend,
} from 'date-fns';

import type { GanttGranularity, GanttItem, GanttRange } from './gantt-types';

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

export function axisTicks(range: GanttRange, granularity: GanttGranularity): AxisTick[] {
  if (range.end.getTime() <= range.start.getTime()) return [];
  const interval = { start: range.start, end: range.end };
  // Exclusive end: a tick sits at the start of each cell; the cell at the very
  // end boundary is not drawn (keeps N cells for an N-unit span).
  const within = (date: Date) =>
    date.getTime() >= range.start.getTime() && date.getTime() < range.end.getTime();

  if (granularity === 'month') {
    return eachMonthOfInterval(interval)
      .filter(within)
      .map((date) => ({
        key: date.toISOString(),
        leftPct: fractionForDate(date, range) * 100,
        label: format(date, 'MMM'),
        sublabel: format(date, 'yyyy'),
        isWeekend: false,
      }));
  }

  if (granularity === 'week') {
    return eachWeekOfInterval(interval)
      .filter(within)
      .map((date) => ({
        key: date.toISOString(),
        leftPct: fractionForDate(date, range) * 100,
        label: format(date, 'MMM'),
        sublabel: format(date, 'dd'),
        isWeekend: false,
      }));
  }

  return eachDayOfInterval(interval)
    .filter(within)
    .map((date) => ({
      key: date.toISOString(),
      leftPct: fractionForDate(date, range) * 100,
      label: format(date, 'EEE'),
      sublabel: format(date, 'dd'),
      isWeekend: isWeekend(date),
    }));
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm --filter @eventorch/ui test`
Expected: PASS — all `gantt-scale.test.ts` cases green.

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @eventorch/ui typecheck`
Expected: PASS — no type errors.

- [ ] **Step 7: Commit**

```bash
git add packages/ui/src/lib/gantt/gantt-types.ts packages/ui/src/lib/gantt/gantt-scale.ts packages/ui/src/lib/gantt/gantt-scale.test.ts
git commit -m "feat(ui): add gantt scale math and types"
```

---

## Task 2: The presentational `<Gantt/>` component + barrel

**Files:**
- Create: `packages/ui/src/lib/gantt/gantt.tsx`
- Create: `packages/ui/src/lib/gantt/index.ts`

No unit test for this task: the component is presentational with no logic of its own (all math is covered in Task 1). It is verified by typecheck/lint here and the visual check in Task 3, per the spec's testing section.

- [ ] **Step 1: Implement the component**

Create `packages/ui/src/lib/gantt/gantt.tsx`:

```tsx
'use client';

import type { CSSProperties } from 'react';

import { cn } from '../utils';
import { axisTicks, barGeometry, fractionForDate } from './gantt-scale';
import type { GanttProps, GanttTone } from './gantt-types';

const DEFAULT_LANE_WIDTH = 230;
const DEFAULT_ROW_HEIGHT = 78;

const toneBarClass: Record<GanttTone, string> = {
  ok: 'bg-ok-tint border-transparent text-ink-2',
  warn: 'bg-warn-tint border-transparent text-ink-2',
  risk: 'bg-risk-tint border-transparent text-ink-2',
  info: 'bg-info-tint border-transparent text-ink-2',
  accent: 'bg-accent-tint border-transparent text-ink-2',
  neutral: 'bg-paper border border-rule-2 text-ink-2',
};

export function Gantt({
  range,
  lanes,
  items,
  milestones = [],
  nowMarker,
  granularity = 'day',
  selectedItemId = null,
  onItemClick,
  onLaneClick,
  laneWidth = DEFAULT_LANE_WIDTH,
  rowHeight = DEFAULT_ROW_HEIGHT,
  emptyState,
  className,
}: GanttProps) {
  if (lanes.length === 0 || items.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-eo-card border border-rule">
        {emptyState ?? (
          <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
            No schedule data to display.
          </p>
        )}
      </div>
    );
  }

  const ticks = axisTicks(range, granularity);
  const gridTemplate = `${laneWidth}px minmax(760px, 1fr)`;
  const nowPct = nowMarker === undefined ? null : fractionForDate(nowMarker, range) * 100;
  const cellCount = Math.max(ticks.length, 1);

  return (
    <div className={cn('bg-eo-card border border-rule rounded-lg overflow-x-auto', className)}>
      <div className="grid" style={{ gridTemplateColumns: gridTemplate }}>
        <div className="bg-paper-2 border-b border-rule text-ink-4 text-[10.5px] font-semibold uppercase tracking-[0.12em]">
          <div className="border-r border-rule p-3 px-4">Workstream</div>
        </div>
        <div className="flex border-b border-rule">
          {ticks.map((tick) => (
            <div
              key={tick.key}
              className={cn(
                'flex-1 border-r border-rule last:border-r-0 p-2 px-1.5 text-center text-ink-4 text-[10.5px] font-semibold uppercase tracking-[0.12em]',
                tick.isWeekend && 'bg-paper-3/55',
              )}
            >
              <span>{tick.label}</span>
              <span className="block font-serif text-[15px] font-medium text-ink">{tick.sublabel}</span>
            </div>
          ))}
        </div>
      </div>

      {lanes.map((lane) => {
        const laneItems = items.filter((item) => item.laneId === lane.id);
        return (
          <div
            key={lane.id}
            className="grid border-t border-rule first:border-t-0"
            style={{ gridTemplateColumns: gridTemplate }}
          >
            <button
              type="button"
              onClick={onLaneClick ? () => onLaneClick(lane) : undefined}
              className={cn(
                'border-r border-rule p-[18px] px-4 text-left',
                onLaneClick && 'cursor-pointer hover:bg-paper-2',
              )}
            >
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                {lane.accent ? (
                  <span className={cn('inline-block flex-shrink-0 w-2 h-2 rounded-full', lane.accent)} />
                ) : null}
                {lane.label}
              </div>
              {lane.meta ? <div className="font-mono text-[11px] text-ink-4 mt-1">{lane.meta}</div> : null}
              {typeof lane.progress === 'number' ? (
                <div className="h-1 rounded-full overflow-hidden bg-rule mt-2">
                  <span className="block h-full rounded-full bg-ink" style={{ width: `${lane.progress}%` }} />
                </div>
              ) : null}
            </button>

            <div
              className="relative"
              style={{
                minHeight: rowHeight,
                backgroundImage: 'linear-gradient(to right, var(--rule) 1px, transparent 1px)',
                backgroundSize: `calc(100% / ${cellCount}) 100%`,
              }}
            >
              {nowPct === null ? null : (
                <span className="absolute top-0 bottom-0 w-[1px] bg-accent" style={{ left: `${nowPct}%` }} />
              )}
              {laneItems.map((item) => {
                const { leftPct, widthPct } = barGeometry(item, range);
                const dimmed = selectedItemId !== null && selectedItemId !== item.id;
                const style: CSSProperties = {
                  left: `${leftPct}%`,
                  width: `calc(${widthPct}% - 4px)`,
                  top: (item.row ?? 0) === 1 ? '46px' : '14px',
                };
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={onItemClick ? () => onItemClick(item) : undefined}
                    style={style}
                    className={cn(
                      'absolute flex items-center gap-1.5 h-6 px-2 rounded-md text-[11.5px] overflow-hidden text-ellipsis whitespace-nowrap transition-opacity',
                      toneBarClass[item.tone ?? 'neutral'],
                      onItemClick && 'cursor-pointer',
                      dimmed && 'opacity-30',
                      selectedItemId === item.id && 'ring-1 ring-accent',
                    )}
                  >
                    <span className="flex-shrink-0 w-[5px] h-[5px] rounded-full bg-ink-5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {milestones.length > 0 ? (
        <div className="grid border-t border-rule" style={{ gridTemplateColumns: gridTemplate }}>
          <div className="border-r border-rule p-2 px-4 text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">
            Milestones
          </div>
          <div className="relative h-9">
            {milestones.map((milestone) => (
              <span
                key={milestone.id}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${fractionForDate(milestone.date, range) * 100}%` }}
                title={milestone.label}
              >
                <span className="inline-block w-[10px] h-[10px] rotate-45 bg-accent" />
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 2: Create the barrel**

Create `packages/ui/src/lib/gantt/index.ts`:

```ts
export { Gantt } from './gantt';
export type {
  GanttGranularity,
  GanttItem,
  GanttLane,
  GanttMilestone,
  GanttProps,
  GanttRange,
  GanttTone,
} from './gantt-types';
```

- [ ] **Step 3: Typecheck and lint the package**

Run: `pnpm --filter @eventorch/ui typecheck && pnpm --filter @eventorch/ui lint`
Expected: PASS — no type errors, no lint warnings (lint runs with `--max-warnings 0`).

- [ ] **Step 4: Run the package tests (ensure nothing regressed)**

Run: `pnpm --filter @eventorch/ui test`
Expected: PASS — Task 1 tests still green.

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/lib/gantt/gantt.tsx packages/ui/src/lib/gantt/index.ts
git commit -m "feat(ui): add presentational Gantt component"
```

---

## Task 3: Rewire the programme dashboard to consume `<Gantt/>`

**Files:**
- Modify: `apps/eventorch-app/src/modules/events/_views/dashboards/programme-dashboard.tsx`

Goal: delete the inline Gantt markup (`ProgrammeFrame`'s table + `dayLabels` + `toneBgMap`) and render `<Gantt/>` from mapped data, preserving the exact current look. The dummy `EventorchData` stays dummy. The existing `Milestones` block is left unchanged.

The prototype lays tasks on a fixed 12-column day grid and draws the now-marker at 37.5%. We anchor that to a real 12-day window starting **Monday 26 Jan 2026** — chosen because Jan 26 2026 is a Monday and the following 12 days reproduce the prototype's exact `Mon 26 … Fri 06` header labels.

- [ ] **Step 1: Replace the top imports and `ProgrammeFrame`**

Open `apps/eventorch-app/src/modules/events/_views/dashboards/programme-dashboard.tsx`.

Replace the import block at the top of the file (lines 1–6, from `'use client';` through the `streamClass` import) with:

```tsx
'use client';

import { Gantt, type GanttItem, type GanttLane } from '@eventorch/ui/lib/gantt';
import { Icon } from '@eventorch/ui/lib/icons/icon';
import { DesignShell } from './shared/design-shell';
import type { EventorchData } from './shared/design-types';
import { streamClass } from './shared/design-utils';

// The prototype lays tasks on a fixed 12-day grid (column units 0–12). Anchor it
// to a real reference window starting Mon 26 Jan 2026 (a Monday whose next 12 days
// reproduce the prototype's exact header labels) so the look is unchanged. Real
// snapshot dates replace this window in a later slice.
const DAY_MS = 24 * 60 * 60 * 1000;
const GANTT_BASE = new Date(2026, 0, 26);
const GANTT_RANGE = {
  start: GANTT_BASE,
  end: new Date(GANTT_BASE.getTime() + 12 * DAY_MS),
};
// Prototype now-marker sat at 37.5% → 4.5 / 12 days. Use ms math because
// date-fns addDays truncates fractional amounts.
const GANTT_NOW = new Date(GANTT_BASE.getTime() + 4.5 * DAY_MS);
```

Then delete the standalone `dayLabels` constant (the `const dayLabels = [...] as const;` block) and replace the entire `ProgrammeFrame` function (including its inner `toneBgMap`) with:

```tsx
function ProgrammeFrame({ data }: { readonly data: EventorchData }) {
  const lanes: GanttLane[] = data.workstreams.map((workstream) => ({
    id: workstream.id,
    label: workstream.name,
    accent: streamClass(workstream.tone),
    meta: `${workstream.services} services - ${workstream.progress}% ready`,
    progress: workstream.progress,
  }));

  const items: GanttItem[] = data.programmeTasks.map((task, index) => ({
    id: `${task.lane}-${index}`,
    laneId: task.lane,
    label: task.label,
    tone: task.tone ?? 'neutral',
    row: task.row,
    start: new Date(GANTT_BASE.getTime() + task.start * DAY_MS),
    end: new Date(GANTT_BASE.getTime() + (task.start + task.span) * DAY_MS),
  }));

  return (
    <Gantt
      range={GANTT_RANGE}
      lanes={lanes}
      items={items}
      nowMarker={GANTT_NOW}
      granularity="day"
      emptyState={
        <>
          <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">
            No programme lanes available
          </h3>
          <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
            The current server snapshot does not contain enough service timing data to render the
            workstream programme.
          </p>
        </>
      }
    />
  );
}
```

Leave the `Milestones` function and the `EventorchProgrammeDashboard` export exactly as they are — they still reference `Icon` (kept) and render `<ProgrammeFrame data={data} />` and `<Milestones data={data} />`.

- [ ] **Step 2: Typecheck the app**

Run: `pnpm --filter eventorch-app typecheck`
Expected: PASS. If the package name differs, discover it with `node -e "console.log(require('./apps/eventorch-app/package.json').name)"` and use that name. A failure here on `@eventorch/ui/lib/gantt` resolution means the barrel path is wrong — confirm `packages/ui/src/lib/gantt/index.ts` exists (mirrors `lib/dashboard/index.ts`).

- [ ] **Step 3: Lint the app**

Run: `pnpm --filter eventorch-app lint`
Expected: PASS — no unused-import warnings (the old `dayLabels`/`toneBgMap` are gone; `Icon`, `DesignShell`, `streamClass`, `EventorchData` are all still used).

- [ ] **Step 4: Visual verification**

Run the app and open `http://localhost:3003/events/1c50cbec-7186-4484-b0a5-806f0a06d411/coordination`.
Expected: the programme timeline renders **identically** to before — same lane labels, same `Mon 26 … Fri 06` day header, same weekend shading on Sat 31 / Sun 01, same task bar positions and tones, same now-marker at ~37.5%, and the Service milestones strip below it unchanged.

- [ ] **Step 5: Commit**

```bash
git add apps/eventorch-app/src/modules/events/_views/dashboards/programme-dashboard.tsx
git commit -m "refactor(events): consume shared Gantt in programme dashboard"
```

---

## Self-Review Notes

- **Spec coverage:** placement/files (Task 1–2), generic date-based data contract (Task 1 types), presentational rendering with tokens (Task 2), render+click+selection with `onItemMove` seam (Task 2 props), dashboard rewire preserving look (Task 3), scale unit tests + typecheck/lint/visual verification (all tasks) — all covered.
- **Type consistency:** `GanttProps`/`GanttItem`/`GanttLane`/`GanttTone`/`GanttRange`/`GanttGranularity` defined in Task 1 and consumed unchanged in Tasks 2–3. `axisTicks`/`barGeometry`/`fractionForDate`/`clampFraction` signatures match between `gantt-scale.ts`, its test, and `gantt.tsx`. `EventorchTone` (`ok|warn|risk|info|accent`) is a subset of `GanttTone`, so `task.tone ?? 'neutral'` type-checks.
- **No placeholders:** every code step contains full, copy-pasteable content.
