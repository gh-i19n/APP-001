/** Stable cache identities owned by this capability. */
export const eventCatalogQueryKeys = {
  events: {
    all: ["events"] as const,

    list: (parameters?: Record<string, string>) =>
      ["events", "list", parameters] as const,

    portfolioSnapshot: (asOf: string) =>
      ["events", "portfolio-snapshot", asOf] as const,

    plannerBlueprint: (identifier?: string) =>
      ["events", "planner-blueprint", identifier ?? "latest"] as const,
  },
} as const;
