/** Stable cache identities owned by this capability. */
export const documentsQueryKeys = {
  planning: {
    documents: (eventId: string) => ["planning", eventId, "documents"] as const,
  },
} as const;
