'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { httpClient } from '@/lib/http/http-adapter';
import {
  NotificationPreferencesService,
  type NotificationPreferences,
} from '../services/notification-preferences.service';

const service = new NotificationPreferencesService(httpClient);

export function useNotificationPreferences() {
  return useQuery({
    queryKey: queryKeyRegistry.organizations.notificationPreferences(),
    queryFn: () => service.get(),
  });
}

export function useUpdateNotificationPreferencesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (prefs: NotificationPreferences) => service.update(prefs),
    onSuccess: (data) => {
      queryClient.setQueryData(
        queryKeyRegistry.organizations.notificationPreferences(),
        data
      );
    },
  });
}
