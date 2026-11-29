/** Stable cache identities owned by this capability. */
export const suppliersQueryKeys = {
  providers: {
    all: ["providers"] as const,

    search: (parameters?: Record<string, string>) =>
      ["providers", "search", parameters] as const,

    detail: (providerId: string) => ["providers", providerId] as const,

    discovery: (parameters: Record<string, string>) =>
      ["providers", "discovery", parameters] as const,
  },
} as const;
