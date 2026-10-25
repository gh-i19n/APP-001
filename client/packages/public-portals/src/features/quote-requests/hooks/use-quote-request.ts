"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HttpAdapter } from "../../../infrastructure/http/http-adapter";
import { QuoteRequestService } from "../services/quote-request.service";
import type { SubmitQuoteRequestPayload } from "../types/quote-request";

const service = new QuoteRequestService(new HttpAdapter());

function key(token: string) {
  return ["vendor-quote-request", token] as const;
}

export function useQuoteRequest(token: string | undefined) {
  return useQuery({
    queryKey: key(token ?? ""),
    queryFn: () => service.get(token!),
    enabled: Boolean(token),
    retry: false,
    staleTime: 0,
  });
}

export function useSubmitQuoteRequest(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SubmitQuoteRequestPayload) =>
      service.submit(token!, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key(token ?? "") });
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: key(token ?? "") });
    },
  });
}

export function useDeclineQuoteRequest(token: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (note?: string) => service.decline(token!, note),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key(token ?? "") });
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: key(token ?? "") });
    },
  });
}
