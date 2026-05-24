export const queryKeyRegistry = {
  events: {
    all: ['events'] as const,
    list: (parameters?: Record<string, string>) =>
      ['events', 'list', parameters] as const,
    detail: (identifier: string) => ['events', identifier] as const,
    dashboard: (identifier: string) =>
      ['events', identifier, 'dashboard'] as const,
    plannerBlueprint: (identifier?: string) =>
      ['events', 'planner-blueprint', identifier ?? 'latest'] as const,
    graph: (identifier: string) => ['events', identifier, 'graph'] as const,
    criticalPath: (identifier: string) =>
      ['events', identifier, 'critical-path'] as const,
    audit: (identifier: string) => ['events', identifier, 'audit'] as const,
  },

  planning: {
    snapshot: (eventId: string) =>
      ['planning', eventId, 'snapshot'] as const,
    services: (eventId: string) =>
      ['planning', eventId, 'services'] as const,
    serviceDetail: (eventId: string, serviceId: string) =>
      ['planning', eventId, 'services', serviceId] as const,
    dependencies: (eventId: string) =>
      ['planning', eventId, 'dependencies'] as const,
    budget: (eventId: string) =>
      ['planning', eventId, 'budget'] as const,
    risks: (eventId: string) =>
      ['planning', eventId, 'risks'] as const,
    deliverables: (eventId: string) =>
      ['planning', eventId, 'deliverables'] as const,
    reviewItems: (eventId: string) =>
      ['planning', eventId, 'review'] as const,
    planEngine: (eventId: string) =>
      ['planning', eventId, 'plan-engine'] as const,
  },

  providers: {
    all: ['providers'] as const,
    search: (parameters?: Record<string, string>) =>
      ['providers', 'search', parameters] as const,
    detail: (providerId: string) =>
      ['providers', providerId] as const,
  },

  tasks: {
    list: (eventIdentifier: string) => ['tasks', eventIdentifier] as const,
    detail: (eventIdentifier: string, taskIdentifier: string) =>
      ['tasks', eventIdentifier, taskIdentifier] as const,
  },

  resources: {
    all: (organizationIdentifier: string) =>
      ['resources', organizationIdentifier] as const,
    eventResources: (eventIdentifier: string) =>
      ['resources', 'event', eventIdentifier] as const,
    conflicts: (eventIdentifier: string) =>
      ['resources', 'conflicts', eventIdentifier] as const,
  },

  actors: {
    eventActors: (eventIdentifier: string) =>
      ['actors', eventIdentifier] as const,
  },

  notifications: {
    list: () => ['notifications'] as const,
    unreadCount: () => ['notifications', 'unread-count'] as const,
  },

  organizations: {
    detail: (organizationIdentifier: string) =>
      ['organizations', organizationIdentifier] as const,
    users: (organizationIdentifier: string) =>
      ['organizations', organizationIdentifier, 'users'] as const,
  },
} as const;

export { queryKeyRegistry as queryKeys };
