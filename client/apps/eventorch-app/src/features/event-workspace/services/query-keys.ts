/** Stable cache identities owned by this capability. */
export const eventWorkspaceQueryKeys = {
  events: {
    detail: (identifier: string) => ["events", identifier] as const,

    dashboard: (identifier: string) =>
      ["events", identifier, "dashboard"] as const,

    graph: (identifier: string) => ["events", identifier, "graph"] as const,

    stageReadiness: (identifier: string, stage: string) =>
      ["events", identifier, "stage-readiness", stage] as const,

    criticalPath: (identifier: string) =>
      ["events", identifier, "critical-path"] as const,

    audit: (identifier: string) => ["events", identifier, "audit"] as const,
  },
  planning: {
    snapshot: (eventId: string) => ["planning", eventId, "snapshot"] as const,
  },
  resources: {
    all: (organizationIdentifier: string) =>
      ["resources", organizationIdentifier] as const,

    eventResources: (eventIdentifier: string) =>
      ["resources", "event", eventIdentifier] as const,

    conflicts: (eventIdentifier: string) =>
      ["resources", "conflicts", eventIdentifier] as const,
  },
  actors: {
    eventActors: (eventIdentifier: string) =>
      ["actors", eventIdentifier] as const,
  },
  corporate: {
    dashboardSnapshotByPlan: (planId: string) =>
      ["corporate-planning", "dashboard-snapshot", "plan", planId] as const,

    dashboardSnapshotByEvent: (eventId: string) =>
      ["corporate-planning", "dashboard-snapshot", "event", eventId] as const,
  },
} as const;
