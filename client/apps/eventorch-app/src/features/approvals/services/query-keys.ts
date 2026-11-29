/** Stable cache identities owned by this capability. */
export const approvalsQueryKeys = {
  planning: {
    approvals: (eventId: string) => ["planning", eventId, "approvals"] as const,
  },
} as const;
