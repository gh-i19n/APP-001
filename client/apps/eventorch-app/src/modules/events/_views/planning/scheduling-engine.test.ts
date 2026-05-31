import { describe, expect, it } from 'vitest';

import { buildSchedule, type ScheduleInput, type SchedulableService } from './scheduling-engine';

const DAY = 24 * 60 * 60 * 1000;

const service = (over: Partial<SchedulableService> & Pick<SchedulableService, 'id'>): SchedulableService => ({
  serviceCode: null,
  label: over.id,
  status: 'IDENTIFIED',
  timing: 'PRE_EVENT',
  workstreamId: 'ws1',
  riskIds: [],
  readiness: null,
  ...over,
});

const ws1 = {
  id: 'ws1',
  code: 'WS-1',
  name: 'Venue',
  ownerRole: 'Ops',
  progressPercent: 40,
};

const input = (over: Partial<ScheduleInput> = {}): ScheduleInput => ({
  overview: { startDate: '2026-06-15', endDate: '2026-06-16' },
  workstreams: [ws1],
  serviceGraph: { nodes: [service({ id: 's1' })] },
  dependencyGraph: { edges: [] },
  ...over,
});

const NOW = new Date(2026, 5, 1);

describe('buildSchedule', () => {
  it('returns null when the event has no start date', () => {
    expect(buildSchedule(input({ overview: { startDate: null, endDate: null } }), NOW)).toBeNull();
  });

  it('anchors the range to pre/post windows around the event', () => {
    const schedule = buildSchedule(input(), NOW)!;
    const eventStart = new Date(2026, 5, 15).getTime();
    const eventEnd = new Date(2026, 5, 16).getTime();
    expect(schedule.range.start.getTime()).toBe(eventStart - 30 * DAY);
    expect(schedule.range.end.getTime()).toBe(eventEnd + 14 * DAY);
  });

  it('passes the injected now through as the marker', () => {
    expect(buildSchedule(input(), NOW)!.nowMarker).toBe(NOW);
  });

  it('places a PRE_EVENT depth-0 service at the start of the pre-event region', () => {
    const schedule = buildSchedule(input(), NOW)!;
    const item = schedule.items.find((i) => i.id === 's1')!;
    expect(item.start.getTime()).toBe(schedule.range.start.getTime());
  });

  it('staggers a dependent service later than its prerequisite', () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: { nodes: [service({ id: 's1' }), service({ id: 's2' })] },
        dependencyGraph: {
          edges: [
            { id: 'e', fromId: 's1', fromNode: 's1', toId: 's2', toNode: 's2', criticality: 'HIGH' },
          ],
        },
      }),
      NOW,
    )!;
    const a = schedule.items.find((i) => i.id === 's1')!;
    const b = schedule.items.find((i) => i.id === 's2')!;
    expect(b.start.getTime()).toBeGreaterThan(a.start.getTime());
  });

  it('places an EVENT_DAY service within the event window', () => {
    const schedule = buildSchedule(
      input({ serviceGraph: { nodes: [service({ id: 's1', timing: 'EVENT_DAY' })] } }),
      NOW,
    )!;
    const item = schedule.items.find((i) => i.id === 's1')!;
    expect(item.start.getTime()).toBeGreaterThanOrEqual(new Date(2026, 5, 15).getTime());
    expect(item.end.getTime()).toBeLessThanOrEqual(new Date(2026, 5, 16).getTime());
  });

  it('derives tone from readiness, risk, and status', () => {
    const schedule = buildSchedule(
      input({
        serviceGraph: {
          nodes: [
            service({ id: 'blocked', readiness: { planning: 'BLOCKED' } }),
            service({ id: 'risky', riskIds: ['r1'] }),
            service({ id: 'scoped', status: 'SCOPED' }),
            service({ id: 'plain' }),
          ],
        },
      }),
      NOW,
    )!;
    const toneOf = (id: string) => schedule.items.find((i) => i.id === id)!.tone;
    expect(toneOf('blocked')).toBe('risk');
    expect(toneOf('risky')).toBe('warn');
    expect(toneOf('scoped')).toBe('ok');
    expect(toneOf('plain')).toBe('neutral');
  });

  it('alternates rows for same-lane, same-depth services', () => {
    const schedule = buildSchedule(
      input({ serviceGraph: { nodes: [service({ id: 's1' }), service({ id: 's2' })] } }),
      NOW,
    )!;
    const rows = ['s1', 's2'].map((id) => schedule.items.find((i) => i.id === id)!.row);
    expect(rows).toEqual([0, 1]);
  });

  it('builds one lane per populated workstream', () => {
    const schedule = buildSchedule(input(), NOW)!;
    expect(schedule.lanes.map((l) => l.id)).toEqual(['ws1']);
    expect(schedule.lanes[0]).toMatchObject({ label: 'Venue', progress: 40 });
  });
});
