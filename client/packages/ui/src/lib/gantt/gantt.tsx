'use client';

import type { CSSProperties } from 'react';

import { cn } from '../utils';
import { axisTicks, barGeometry, fractionForDate } from './gantt-scale';
import type { GanttLane, GanttProps, GanttTone } from './gantt-types';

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

function renderLaneLabel(lane: GanttLane, onLaneClick: ((lane: GanttLane) => void) | undefined) {
  const inner = (
    <>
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
    </>
  );
  return onLaneClick ? (
    <button
      type="button"
      onClick={() => onLaneClick(lane)}
      className="border-r border-rule p-[18px] px-4 text-left cursor-pointer hover:bg-paper-2"
    >
      {inner}
    </button>
  ) : (
    <div className="border-r border-rule p-[18px] px-4 text-left">{inner}</div>
  );
}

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
  laneColumnLabel = 'Workstream',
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
          <div className="border-r border-rule p-3 px-4">{laneColumnLabel}</div>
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
            {renderLaneLabel(lane, onLaneClick)}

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
                  width: widthPct === 0 ? '0px' : `calc(${widthPct}% - 4px)`,
                  top: (item.row ?? 0) === 1 ? '46px' : '14px',
                };
                const barClass = cn(
                  'absolute flex items-center gap-1.5 h-6 px-2 rounded-md text-[11.5px] overflow-hidden text-ellipsis whitespace-nowrap transition-opacity',
                  toneBarClass[item.tone ?? 'neutral'],
                  onItemClick && 'cursor-pointer',
                  dimmed && 'opacity-30',
                  selectedItemId === item.id && 'ring-1 ring-accent',
                );
                const barInner = (
                  <>
                    <span className="flex-shrink-0 w-[5px] h-[5px] rounded-full bg-ink-5" />
                    {item.label}
                  </>
                );
                return onItemClick ? (
                  <button type="button" key={item.id} onClick={() => onItemClick(item)} style={style} className={barClass}>
                    {barInner}
                  </button>
                ) : (
                  <div key={item.id} style={style} className={barClass}>
                    {barInner}
                  </div>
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
