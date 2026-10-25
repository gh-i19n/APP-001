/** Stable cache identities owned by this capability. */
export const serviceEngagementsQueryKeys = {
  planning: {
    services: (eventId: string) => ["planning", eventId, "services"] as const,

    serviceDetail: (eventId: string, serviceId: string) =>
      ["planning", eventId, "services", serviceId] as const,

    dependencies: (eventId: string) =>
      ["planning", eventId, "dependencies"] as const,

    tools: (eventId: string) => ["planning", eventId, "tools"] as const,

    toolsByCapability: (eventId: string, capability: string) =>
      ["planning", eventId, "tools", capability] as const,
  },
  corporate: {
    capabilities: (planId: string) =>
      ["corporate-planning", "capabilities", planId] as const,

    services: (planId: string) =>
      ["corporate-planning", "services", planId] as const,

    dependencies: (planId: string) =>
      ["corporate-planning", "dependencies", planId] as const,

    capabilityCatalog: (planId: string, capability: string) =>
      ["corporate-planning", "capability-catalog", planId, capability] as const,

    capabilityCatalogList: (planId: string) =>
      ["corporate-planning", "capability-catalog-list", planId] as const,
  },
} as const;
