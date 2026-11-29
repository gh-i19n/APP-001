/** Stable cache identities owned by this capability. */
export const closeoutQueryKeys = {
  planning: {
    closeoutChecklist: (eventId: string) =>
      ["planning", eventId, "closeout-checklist"] as const,
  },
} as const;
