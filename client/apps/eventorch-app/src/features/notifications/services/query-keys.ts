/** Stable cache identities owned by this capability. */
export const notificationsQueryKeys = {
  notifications: {
    all: () => ["notifications"] as const,

    list: (page = 0, size = 8, unreadOnly = false) =>
      ["notifications", "list", page, size, unreadOnly] as const,
  },
  organizations: {
    notificationPreferences: () =>
      ["organizations", "notification-preferences"] as const,
  },
} as const;
