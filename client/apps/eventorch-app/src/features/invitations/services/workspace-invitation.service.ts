"use client";

import type {
  ApiResponse,
  AuthenticationResponse,
} from "@/features/authentication/types/index";
import { httpClient } from "@/infrastructure/http/http-adapter";

import type { EventRole } from "@eventorch/api/contracts/corporate-planning";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface WorkspaceInvitationDetails {
  id: string;
  eventId: string;
  eventName: string;
  invitedByName: string;
  email: string;
  displayName: string | null;
  eventRole: EventRole;
  status: string;
  expiresAt: string;
}

export interface AcceptInvitePayload {
  password: string;
  firstName?: string;
  lastName?: string;
}

async function fetchInvitation(
  token: string,
): Promise<WorkspaceInvitationDetails> {
  const res = await httpClient.get<ApiResponse<WorkspaceInvitationDetails>>(
    `/api/v1/workspace-invitations/${token}`,
  );
  if (!res?.data?.data) throw new Error("Invitation not found or expired");
  return res.data.data;
}

async function acceptInvitation(
  token: string,
  payload: AcceptInvitePayload,
): Promise<AuthenticationResponse> {
  const res = await httpClient.post<ApiResponse<AuthenticationResponse>>(
    `/api/v1/workspace-invitations/${token}/accept`,
    payload,
  );
  if (!res?.data?.data) {
    throw new Error(
      (res?.data as ApiResponse<unknown>)?.message ??
        "Failed to accept invitation",
    );
  }
  return res.data.data;
}

export function useWorkspaceInvitation(token: string) {
  return useQuery({
    queryKey: ["workspace-invitation", token],
    queryFn: () => fetchInvitation(token),
    retry: false,
    staleTime: Infinity,
  });
}

export function useAcceptWorkspaceInvitation(token: string) {
  return useMutation({
    mutationFn: (payload: AcceptInvitePayload) =>
      acceptInvitation(token, payload),
  });
}

export function useEventWorkspaceInvitations(eventId: string, enabled = true) {
  return useQuery({
    queryKey: conceptQueryKeys.corporate.workspaceInvitations(eventId),
    queryFn: async () => {
      const res = await httpClient.get<
        ApiResponse<WorkspaceInvitationDetails[]>
      >(`/api/v1/events/${eventId}/workspace-invitations`);
      return res?.data?.data ?? [];
    },
    enabled: Boolean(eventId) && enabled,
    staleTime: 30_000,
  });
}

export function useRevokeWorkspaceInviteMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      await httpClient.delete(
        `/api/v1/events/${eventId}/workspace-invitations/${invitationId}`,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: conceptQueryKeys.corporate.workspaceInvitations(eventId),
      });
    },
  });
}

import { conceptQueryKeys } from "@/features/concept/services/query-keys";
