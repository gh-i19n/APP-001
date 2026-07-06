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

export const UNASSIGNED_LANE_ID = '__unassigned__';

/** Maps every id form a backend link might use (uuid, serviceCode, label) to the canonical id. */
export function buildServiceLookup(services: readonly ServiceIdFields[]): Map<string, string> {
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
  const resolve = (idCandidate: string | null, nodeCandidate: string | null): string | null => {
    if (idCandidate && lookup.has(idCandidate)) return lookup.get(idCandidate)!;
    if (nodeCandidate && lookup.has(nodeCandidate)) return lookup.get(nodeCandidate)!;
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
  const matches = (service: ServiceLaneFields, ws: WorkstreamFields): boolean => {
    if (!service.workstreamId) return false;
    return service.workstreamId === ws.id || (ws.code !== null && service.workstreamId === ws.code);
  };

  const groups: WorkstreamGroup[] = workstreams
    .map((ws) => ({
      id: ws.id,
      name: ws.name,
      ownerRole: ws.ownerRole,
      progress: ws.progressPercent,
      serviceIds: services.filter((service) => matches(service, ws)).map((service) => service.id),
    }))
    .filter((group) => group.serviceIds.length > 0);

  const orphans = services.filter(
    (service) => !service.workstreamId || !workstreamKeys.has(service.workstreamId),
  );
  if (orphans.length > 0) {
    groups.push({
      id: UNASSIGNED_LANE_ID,
      name: 'Unassigned',
      ownerRole: null,
      progress: null,
      serviceIds: orphans.map((service) => service.id),
    });
  }
  return groups;
}
