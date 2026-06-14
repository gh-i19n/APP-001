"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpAdapter } from "../http/http-adapter";
import { ApprovalService } from "../services/approval.service";
import type { GovernanceDecisionPayload } from "../types/approval";

const service = new ApprovalService(new HttpAdapter());

function queryKey(token: string) {
  return ["governance", token] as const;
}

export function useGovernanceApproval(token: string | undefined) {
  return useQuery({
    queryKey: queryKey(token ?? ""),
    queryFn: () => service.getByToken(token!),
    enabled: Boolean(token),
    retry: 1,
    staleTime: 30_000,
  });
}

export function useSubmitDecision(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GovernanceDecisionPayload) =>
      service.decide(token!, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKey(token ?? ""),
      });
    },
  });
}
