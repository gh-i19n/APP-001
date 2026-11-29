"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import { ClientPortalService } from "../services/client-portal.service";
import type { ClientPortalDecisionPayload } from "../types/client-portal";

const service = new ClientPortalService(new HttpAdapter());

function queryKey(token: string) {
  return ["client-portal", token] as const;
}

export function useClientPortal(token: string | undefined) {
  return useQuery({
    queryKey: queryKey(token ?? ""),
    queryFn: () => service.getByToken(token!),
    enabled: Boolean(token),
    retry: 1,
    staleTime: 30_000,
  });
}

export function useSubmitClientDecision(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      approvalId,
      payload,
    }: {
      readonly approvalId: string;
      readonly payload: ClientPortalDecisionPayload;
    }) => service.decide(token!, approvalId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKey(token ?? ""),
      });
    },
  });
}
