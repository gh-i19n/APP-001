/** Stable cache identities owned by this capability. */
export const budgetingQueryKeys = {
  planning: {
    budget: (eventId: string) => ["planning", eventId, "budget"] as const,

    budgetEstimate: (eventId: string) =>
      ["planning", eventId, "budget", "estimate"] as const,

    pendingEstimateImport: (eventId: string) =>
      ["planning", eventId, "budget", "pending-import"] as const,

    commercialGuardrail: (eventId: string) =>
      ["planning", eventId, "commercial-guardrail"] as const,
  },
} as const;
