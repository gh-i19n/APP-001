"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { httpClient } from "@/lib/http/http-adapter";
import {
  UserProfileService,
  type UpdateUserProfileRequest,
} from "../services/user-profile.service";
import { bffClient } from "@/lib/http/bff-client";
import { useSession } from "@/lib/session";

const service = new UserProfileService(httpClient);

export function useUserProfile() {
  return useQuery({
    queryKey: queryKeyRegistry.users.me(),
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
      queryClient.setQueryData(queryKeyRegistry.users.me(), data);

      // Invalidate org members list (self also appears there)
      queryClient.invalidateQueries({
        queryKey: queryKeyRegistry.organizations.users("current"),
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
