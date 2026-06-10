"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/http/http-adapter";
import type { ApiResponse } from "@/modules/auth/types";

interface CompleteOnboardingPayload {
  userType: string;
}

async function completeOnboarding(
  payload: CompleteOnboardingPayload,
): Promise<void> {
  const res = await httpClient.post<ApiResponse<unknown>>(
    "/api/v1/users/me/onboarding-complete",
    payload,
  );
  if (!res || res.status >= 400)
    throw new Error("Failed to complete onboarding");

  await fetch("/api/auth/session", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      onboardingCompleted: true,
      userType: payload.userType,
    }),
  });
}

export function useCompleteOnboardingMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeOnboarding,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
  });
}
