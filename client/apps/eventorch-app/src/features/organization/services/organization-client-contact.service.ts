"use client";

import type { ApiResponse } from "@/features/authentication/types/index";
import { httpClient } from "@/infrastructure/http/http-adapter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface OrganizationClientContact {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: string | null;
}

export interface NewOrganizationClientContact {
  readonly name: string;
  readonly email: string;
  readonly role: string;
}

export function useOrganizationClientContacts() {
  return useQuery({
    queryKey: ["organization", "client-contacts"],
    queryFn: async () => {
      const res = await httpClient.get<
        ApiResponse<OrganizationClientContact[]>
      >("/api/v1/organization/client-contacts");
      if (!res || res.status >= 400) {
        throw new Error("Unable to load client contacts.");
      }
      return res.data.data ?? [];
    },
  });
}

export function useAddOrganizationClientContactMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (contact: NewOrganizationClientContact) => {
      const res = await httpClient.post<ApiResponse<OrganizationClientContact>>(
        "/api/v1/organization/client-contacts",
        contact,
      );
      if (!res || res.status >= 400 || !res.data.data) {
        const message = res?.data?.message ?? "Unable to add client contact.";
        throw new Error(message);
      }
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organization", "client-contacts"],
      });
    },
  });
}
