"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import {
  declineQuoteRequest,
  getQuoteRequest,
  quoteRequestKeys,
  submitSupplierProposal,
} from "../services/quote-request-service";
export function useQuoteRequestWorkflow(id: string) {
  const queryClient = useQueryClient();
  const request = useQuery({
    queryKey: quoteRequestKeys.detail(id),
    queryFn: () => getQuoteRequest(id),
    retry: false,
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const values = Object.fromEntries(
      new FormData(event.currentTarget).entries(),
    );
    try {
      await submitSupplierProposal(id, values);
      await queryClient.invalidateQueries({
        queryKey: quoteRequestKeys.detail(id),
      });
      await queryClient.invalidateQueries({ queryKey: quoteRequestKeys.all });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not send your quote.",
      );
    } finally {
      setPending(false);
    }
  }

  async function decline() {
    setPending(true);
    setError(null);
    try {
      await declineQuoteRequest(id);
      await queryClient.invalidateQueries({
        queryKey: quoteRequestKeys.detail(id),
      });
      await queryClient.invalidateQueries({ queryKey: quoteRequestKeys.all });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not decline this request.",
      );
    } finally {
      setPending(false);
    }
  }

  return { request, pending, error, submit, decline };
}
