"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpAdapter } from "../http/http-adapter";
import { VendorPortalService } from "../services/vendor-portal.service";
import type {
  VendorDeclinePayload,
  VendorQuotePayload,
} from "../types/vendor-portal";

const service = new VendorPortalService(new HttpAdapter());

function queryKey(token: string) {
  return ["vendor", token] as const;
}

export function useVendorPortal(token: string | undefined) {
  return useQuery({
    queryKey: queryKey(token ?? ""),
    queryFn: () => service.getByToken(token!),
    enabled: Boolean(token),
    retry: 1,
    staleTime: 30_000,
  });
}

export function useSubmitVendorQuote(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      invitationId,
      payload,
    }: {
      readonly invitationId: string;
      readonly payload: VendorQuotePayload;
    }) => service.submitQuote(token!, invitationId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKey(token ?? ""),
      });
    },
  });
}

export function useDeclineVendorRequest(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      invitationId,
      payload,
    }: {
      readonly invitationId: string;
      readonly payload: VendorDeclinePayload;
    }) => service.declineRequest(token!, invitationId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKey(token ?? ""),
      });
    },
  });
}
