/** Stable cache identities owned by this capability. */
export const organizationQueryKeys = {
  planning: {
    authorizationAudit: (eventId: string) =>
      ["planning", eventId, "authorization-audit"] as const,
  },
  corporate: {
    teamMembers: (eventId: string) =>
      ["corporate-planning", "team-members", eventId] as const,

    clientContacts: (eventId: string) =>
      ["corporate-planning", "client-contacts", eventId] as const,
  },
  organizations: {
    detail: (organizationIdentifier: string) =>
      ["organizations", organizationIdentifier] as const,

    users: (organizationIdentifier: string) =>
      ["organizations", organizationIdentifier, "users"] as const,

    members: () => ["organizations", "members"] as const,
  },
} as const;
