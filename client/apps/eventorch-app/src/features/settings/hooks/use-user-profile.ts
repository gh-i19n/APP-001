"use client";

import {
  UserProfileService,
  type UpdateUserProfileRequest,
} from "@/features/settings/services/user-profile.service";
import { bffClient } from "@/infrastructure/http/bff-client";
import { httpClient } from "@/infrastructure/http/http-adapter";

import { useSession } from "@/infrastructure/session/index";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const service = new UserProfileService(httpClient);

export function useUserProfile() {
  return useQuery({
    queryKey: settingsQueryKeys.users.me(),
    queryFn: () => service.get(),
  });
}

export function useUpdateUserProfileMutation() {
  const queryClient = useQueryClient();
  const { refresh: refreshSession } = useSession();

  return useMutation({
    mutationFn: (body: UpdateUserProfileRequest) => service.update(body),
    onSuccess: async (data) => {
      // Update the profile query cache
      queryClient.setQueryData(settingsQueryKeys.users.me(), data);

      // Invalidate org members list (self also appears there)
      queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.organizations.users("current"),
      });

      // Re-sign the session cookie with updated fullName/email
      try {
        await bffClient.patch("auth/session", {
          fullName: `${data.firstName} ${data.lastName}`,
          email: data.email,
        });
        // Refresh the session so the header dropdown updates immediately
        await refreshSession();
      } catch {
        // Session update failure is not critical — profile data is still updated
      }
    },
  });
}

import { organizationQueryKeys } from "@/features/organization/services/query-keys";
import { settingsQueryKeys } from "@/features/settings/services/query-keys";
