"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import { BigIdeaReviewService } from "../services/big-idea-review.service";

const service = new BigIdeaReviewService(new HttpAdapter());

function queryKey(token: string) {
  return ["big-idea-review", token] as const;
}

export function useBigIdeaReview(token: string | undefined) {
  return useQuery({
    queryKey: queryKey(token ?? ""),
    queryFn: () => service.getReview(token!),
    enabled: Boolean(token),
    retry: 1,
    staleTime: 30_000,
  });
}

export function useSubmitBigIdeaDecision(token: string | undefined) {
  return useMutation({
    mutationFn: ({
      decision,
      comment,
    }: {
      readonly decision: string;
      readonly comment: string;
    }) => service.submitDecision(token!, decision, comment),
  });
}

export function useDownloadBigIdeaReview(token: string | undefined) {
  return useMutation({
    mutationFn: ({ format }: { readonly format: "pdf" | "docx" }) =>
      service.downloadReview(token!, format),
  });
}
