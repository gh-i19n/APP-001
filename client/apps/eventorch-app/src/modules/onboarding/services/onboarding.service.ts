"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/http/http-adapter";
import { bffClient } from "@/lib/http/bff-client";
import type { ApiResponse } from "@/modules/auth/types";

interface CompleteOnboardingPayload {
  userType: string;
}

export interface OnboardingTeamMember {
  readonly id: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
  readonly role: string;
}

export interface NewTeamMember {
  readonly firstName: string;
  readonly lastName: string;
  readonly email: string;
}

async function setUserType(userType: string): Promise<void> {
  const res = await httpClient.patch<ApiResponse<unknown>>(
    "/api/v1/users/me/user-type",
    { userType },
  );
  if (!res || res.status >= 400) throw new Error("Failed to set user type");

  await bffClient.patch("auth/session", { userType });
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

  await bffClient.patch("auth/session", {
    onboardingCompleted: true,
    userType: payload.userType,
  });
}

export function useSetUserTypeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setUserType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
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

export function useOnboardingTeamMembers() {
  return useQuery({
    queryKey: ["onboarding", "organization-members"],
    queryFn: async () => {
      const res = await httpClient.get<ApiResponse<OnboardingTeamMember[]>>(
        "/api/v1/organization/members",
      );
      if (!res || res.status >= 400) {
        throw new Error("Unable to load team members.");
      }
      return res.data.data ?? [];
    },
  });
}

export function useAddOnboardingTeamMemberMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (member: NewTeamMember) => {
      const res = await httpClient.post<ApiResponse<OnboardingTeamMember>>(
        "/api/v1/organization/members",
        { ...member, role: "ORG_MEMBER" },
      );
      if (!res || res.status >= 400 || !res.data.data) {
        const message = res?.data?.message ?? "Unable to add team member.";
        throw new Error(message);
      }
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["onboarding", "organization-members"],
      });
    },
  });
}
