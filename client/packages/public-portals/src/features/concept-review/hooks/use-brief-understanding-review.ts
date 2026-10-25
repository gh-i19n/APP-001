"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import { BriefUnderstandingReviewService } from "../services/brief-understanding-review.service";

const service = new BriefUnderstandingReviewService(new HttpAdapter());

function queryKey(token: string) {
  return ["brief-understanding-review", token] as const;
}

export function useBriefUnderstandingReview(token: string | undefined) {
  return useQuery({
    queryKey: queryKey(token ?? ""),
    queryFn: () => service.getReview(token!),
    enabled: Boolean(token),
    retry: 1,
    staleTime: 30_000,
  });
}

export function useSubmitBriefUnderstandingDecision(token: string | undefined) {
  return useMutation({
    mutationFn: ({
      decision,
      comment,
      answers,
    }: {
      readonly decision: "APPROVED" | "CHANGES_REQUESTED";
      readonly comment: string;
      readonly answers: Record<string, Record<string, unknown>>;
    }) => service.submitDecision(token!, decision, comment, answers),
  });
}
