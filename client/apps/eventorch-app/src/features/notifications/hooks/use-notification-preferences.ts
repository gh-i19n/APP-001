"use client";

import {
  NotificationPreferencesService,
  type NotificationPreferences,
} from "@/features/notifications/services/notification-preferences.service";
import { httpClient } from "@/infrastructure/http/http-adapter";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const service = new NotificationPreferencesService(httpClient);

export function useNotificationPreferences() {
  return useQuery({
    queryKey: notificationsQueryKeys.organizations.notificationPreferences(),
    queryFn: () => service.get(),
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (prefs: NotificationPreferences) => service.update(prefs),
    onSuccess: (data) => {
      queryClient.setQueryData(
        notificationsQueryKeys.organizations.notificationPreferences(),
        data,
      );
    },
  });
}

import { notificationsQueryKeys } from "@/features/notifications/services/query-keys";
