/** Stable cache identities owned by this capability. */
export const financialControlQueryKeys = {
  planning: {
    financialControl: (eventId: string) =>
      ["planning", eventId, "financial-control"] as const,

    controlCentre: (eventId: string) =>
      ["planning", eventId, "control-centre"] as const,
  },
} as const;
