import { describe, expect, it } from 'vitest';

import {
  buildServiceLookup,
  computeDepths,
  groupByWorkstream,
  resolveServiceEdges,
  type DependencyEdgeFields,
  type ServiceIdFields,
} from '../service-graph-model';

const svc = (id: string, serviceCode: string | null = null, label = id): ServiceIdFields => ({
  id,
  serviceCode,
  label,
});

describe('buildServiceLookup', () => {
  it('maps id, serviceCode and label to the canonical id', () => {
    const lookup = buildServiceLookup([svc('uuid-1', 'SVC-001', 'Venue')]);
    expect(lookup.get('uuid-1')).toBe('uuid-1');
    expect(lookup.get('SVC-001')).toBe('uuid-1');
    expect(lookup.get('Venue')).toBe('uuid-1');
  });
});

describe('resolveServiceEdges', () => {
  const services = [svc('u1', 'SVC-1'), svc('u2', 'SVC-2')];
  const edge = (over: Partial<DependencyEdgeFields>): DependencyEdgeFields => ({
    id: 'e',
    fromId: null,
    fromNode: '',
    toId: null,
    toNode: '',
    criticality: 'MEDIUM',
    ...over,
  });

  it('resolves by id fields', () => {
    const out = resolveServiceEdges(services, [edge({ fromId: 'u1', toId: 'u2' })]);
    expect(out).toEqual([{ id: 'e', source: 'u1', target: 'u2', criticality: 'MEDIUM' }]);
  });

  it('resolves by node code/label when ids absent', () => {
    const out = resolveServiceEdges(services, [edge({ fromNode: 'SVC-1', toNode: 'SVC-2' })]);
    expect(out[0]).toMatchObject({ source: 'u1', target: 'u2' });
  });

  it('drops self-edges and unresolved edges', () => {
    const out = resolveServiceEdges(services, [
      edge({ fromId: 'u1', toId: 'u1' }),
      edge({ fromId: 'u1', toId: 'nope' }),
    ]);
    expect(out).toHaveLength(0);
  });
});

describe('computeDepths', () => {
  it('assigns increasing depth along a chain', () => {
    const depths = computeDepths(['a', 'b', 'c'], [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'c' },
    ]);
    expect(depths.get('a')).toBe(0);
    expect(depths.get('b')).toBe(1);
    expect(depths.get('c')).toBe(2);
  });

  it('takes the longest path for a diamond', () => {
    const depths = computeDepths(['a', 'b', 'c', 'd'], [
      { source: 'a', target: 'b' },
      { source: 'a', target: 'c' },
      { source: 'b', target: 'd' },
      { source: 'c', target: 'd' },
    ]);
    expect(depths.get('d')).toBe(2);
  });

  it('terminates on a cycle (guarded)', () => {
    const depths = computeDepths(['a', 'b'], [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'a' },
    ]);
    expect(depths.size).toBe(2); // does not hang
  });
});

describe('groupByWorkstream', () => {
  const ws = (id: string, code: string | null, name: string) => ({
    id,
    code,
    name,
    ownerRole: null,
    progressPercent: 50,
  });

  it('matches services by workstream id or code, and buckets orphans', () => {
    const groups = groupByWorkstream(
      [
        { id: 's1', workstreamId: 'ws1' },
        { id: 's2', workstreamId: 'WS-2' }, // matches ws2 by code
        { id: 's3', workstreamId: null }, // orphan
      ],
      [ws('ws1', 'WS-1', 'Venue'), ws('ws2', 'WS-2', 'AV')],
    );
    expect(groups.find((g) => g.id === 'ws1')?.serviceIds).toEqual(['s1']);
    expect(groups.find((g) => g.id === 'ws2')?.serviceIds).toEqual(['s2']);
    const unassigned = groups.find((g) => g.id === '__unassigned__');
    expect(unassigned?.serviceIds).toEqual(['s3']);
    expect(unassigned?.name).toBe('Unassigned');
  });

  it('omits workstreams with no services and omits unassigned when none', () => {
    const groups = groupByWorkstream(
      [{ id: 's1', workstreamId: 'ws1' }],
      [ws('ws1', null, 'Venue'), ws('ws2', null, 'Empty')],
    );
    expect(groups.map((g) => g.id)).toEqual(['ws1']);
  });
});
