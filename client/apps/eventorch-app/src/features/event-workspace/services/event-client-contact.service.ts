"use client";

import type { ApiResponse } from "@/features/authentication/types/index";
import { httpClient } from "@/infrastructure/http/http-adapter";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface EventClientContact {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: string | null;
  readonly createdAt: string;
}

export interface ClientPortalAccess {
  readonly id: string;
  readonly audience: "CLIENT";
  readonly accessStatus: "INVITED" | "ACTIVE" | "REVOKED";
  readonly clientContactId: string;
  readonly providerId: string | null;
  readonly displayName: string;
  readonly email: string | null;
  readonly token: string;
  readonly invitedAt: string;
  readonly activatedAt: string | null;
  readonly revokedAt: string | null;
  readonly lastAccessedAt: string | null;
}

export interface CreateClientContactPayload {
  readonly name: string;
  readonly email: string;
  readonly role?: string;
}

export interface UpdateClientContactPayload {
  readonly name?: string;
  readonly email?: string;
  readonly role?: string;
}

export function useEventClientContacts(eventId: string) {
  return useQuery({
    queryKey: organizationQueryKeys.corporate.clientContacts(eventId),
    enabled: Boolean(eventId),
    queryFn: async () => {
      const res = await httpClient.get<ApiResponse<EventClientContact[]>>(
        `/api/v1/events/${eventId}/client-contacts`,
      );
      return res?.data?.data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useClientPortalAccess(eventId: string) {
  return useQuery({
    queryKey: ["client-portal-access", eventId],
    queryFn: async () => {
      const res = await httpClient.get<ApiResponse<ClientPortalAccess[]>>(
        `/api/v1/events/${eventId}/client-portal-access`,
      );
      return res?.data?.data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useAddClientContactMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateClientContactPayload) => {
      const res = await httpClient.post<ApiResponse<EventClientContact>>(
        `/api/v1/events/${eventId}/client-contacts`,
        payload,
      );
      if (!res || res.status >= 400) {
        const message =
          (res?.data as { message?: string })?.message ??
          "Failed to add contact";
        throw new Error(message);
      }
      return res.data.data!;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.corporate.clientContacts(eventId),
      });
    },
  });
}

export function useUpdateClientContactMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      contactId,
      ...payload
    }: UpdateClientContactPayload & { contactId: string }) => {
      const res = await httpClient.patch<ApiResponse<EventClientContact>>(
        `/api/v1/events/${eventId}/client-contacts/${contactId}`,
        payload,
      );
      if (!res || res.status >= 400) {
        const message =
          (res?.data as { message?: string })?.message ??
          "Failed to update contact";
        throw new Error(message);
      }
      return res.data.data!;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.corporate.clientContacts(eventId),
      });
    },
  });
}

export function useRemoveClientContactMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (contactId: string) => {
      await httpClient.delete(
        `/api/v1/events/${eventId}/client-contacts/${contactId}`,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: organizationQueryKeys.corporate.clientContacts(eventId),
      });
    },
  });
}

export function useGrantClientPortalAccessMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (contactId: string) => {
      const res = await httpClient.post<ApiResponse<ClientPortalAccess>>(
        `/api/v1/events/${eventId}/client-contacts/${contactId}/client-portal-access`,
        {},
      );
      if (!res || res.status >= 400) {
        const message =
          (res?.data as { message?: string })?.message ??
          "Failed to grant client portal access";
        throw new Error(message);
      }
      return res.data.data!;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["client-portal-access", eventId],
      });
    },
  });
}

export function useRevokeClientPortalAccessMutation(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (accessId: string) => {
      const res = await httpClient.delete<ApiResponse<ClientPortalAccess>>(
        `/api/v1/events/${eventId}/client-portal-access/${accessId}`,
      );
      if (!res || res.status >= 400) {
        const message =
          (res?.data as { message?: string })?.message ??
          "Failed to revoke client portal access";
        throw new Error(message);
      }
      return res.data.data!;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["client-portal-access", eventId],
      });
    },
  });
}

import { organizationQueryKeys } from "@/features/organization/services/query-keys";
