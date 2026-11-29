/** Stable cache identities owned by this capability. */
export const procurementQueryKeys = {
  planning: {
    procurement: (eventId: string) =>
      ["planning", eventId, "procurement"] as const,
  },
} as const;
