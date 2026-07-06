"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/http/http-adapter";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import type { ApiResponse } from "@/modules/auth/types";
import type { AuthenticationResponse } from "@/modules/auth/types";
import type { EventRole } from "@/modules/events/types/corporate-planning";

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

export interface SendInvitePayload {
  email: string;
  displayName?: string | null;
  eventRole?: EventRole;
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

export function useEventWorkspaceInvitations(eventId: string) {
  return useQuery({
    queryKey: queryKeyRegistry.corporate.workspaceInvitations(eventId),
    queryFn: async () => {
      const res = await httpClient.get<
        ApiResponse<WorkspaceInvitationDetails[]>
      >(`/api/v1/events/${eventId}/workspace-invitations`);
      return res?.data?.data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useSendWorkspaceInviteMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SendInvitePayload) => {
      const res = await httpClient.post<
        ApiResponse<WorkspaceInvitationDetails>
      >(`/api/v1/events/${eventId}/workspace-invitations`, payload);
      if (!res || res.status >= 400) {
        const message =
          (res?.data as { message?: string })?.message ??
          "Failed to send invitation";
        throw new Error(message);
      }
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeyRegistry.corporate.workspaceInvitations(eventId),
      });
    },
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
        queryKey: queryKeyRegistry.corporate.workspaceInvitations(eventId),
      });
    },
  });
}
