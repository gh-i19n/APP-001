/** Stable cache identities owned by this capability. */
export const settingsQueryKeys = {
  users: {
    me: () => ["users", "me"] as const,
  },
} as const;
