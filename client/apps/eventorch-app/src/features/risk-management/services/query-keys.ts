/** Stable cache identities owned by this capability. */
export const riskManagementQueryKeys = {
  planning: {
    risks: (eventId: string) => ["planning", eventId, "risks"] as const,
  },
  corporate: {
    risks: (planId: string) => ["corporate-planning", "risks", planId] as const,

    openItemRiskConversions: (planId: string) =>
      ["corporate-planning", "open-item-risk-conversions", planId] as const,
  },
} as const;
