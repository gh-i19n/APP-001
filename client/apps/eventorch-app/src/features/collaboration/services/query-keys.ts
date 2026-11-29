/** Stable cache identities owned by this capability. */
export const collaborationQueryKeys = {
  tasks: {
    list: (eventIdentifier: string) => ["tasks", eventIdentifier] as const,

    detail: (eventIdentifier: string, taskIdentifier: string) =>
      ["tasks", eventIdentifier, taskIdentifier] as const,
  },
  collaboration: {
    myWork: (eventId: string) => ["collaboration", eventId, "my-work"] as const,

    myWorkOrg: () => ["collaboration", "org", "my-work"] as const,

    myIssuesOrg: () => ["collaboration", "org", "my-issues"] as const,

    unassignedIssuesOrg: () =>
      ["collaboration", "org", "unassigned-issues"] as const,

    tasks: (eventId: string, stage: string) =>
      ["collaboration", eventId, "tasks", stage] as const,

    comments: (eventId: string, contextType: string, contextId: string) =>
      ["collaboration", eventId, "comments", contextType, contextId] as const,

    activity: (eventId: string) =>
      ["collaboration", eventId, "activity"] as const,

    packageCollaboration: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "package", packageId] as const,

    packageLeadership: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "leadership", packageId] as const,

    packageTeam: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "team", packageId] as const,

    notifications: (eventId: string) =>
      ["collaboration", eventId, "notifications"] as const,
  },
} as const;
