"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "@/lib/http/http-adapter";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import type { ApiResponse } from "@/modules/auth/types";

export interface EventClientContact {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: string | null;
  readonly createdAt: string;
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
    queryKey: queryKeyRegistry.corporate.clientContacts(eventId),
    queryFn: async () => {
      const res = await httpClient.get<ApiResponse<EventClientContact[]>>(
        `/api/v1/events/${eventId}/client-contacts`,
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
        queryKey: queryKeyRegistry.corporate.clientContacts(eventId),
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
        queryKey: queryKeyRegistry.corporate.clientContacts(eventId),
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
        queryKey: queryKeyRegistry.corporate.clientContacts(eventId),
      });
    },
  });
}
