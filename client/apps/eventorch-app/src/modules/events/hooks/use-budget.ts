"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { BudgetService } from "../services/budget.service";
import type {
  AddBudgetLinePayload,
  UpdateBudgetLinePayload,
  UpsertBudgetPayload,
} from "../types/budget";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<BudgetService>(dependencies.BUDGET_SERVICE);

/**
 * Budget is read under different identifiers on different pages (UUID vs.
 * slug — the URL is canonicalized to a slug post-navigation), so exact-key
 * invalidation can silently miss a live surface keyed by the other
 * identifier. Match by shape instead of by the identifier's exact value:
 * every budget/financial-control query looks like
 * `["planning", <anyIdentifier>, "budget" | "financial-control"]`.
 */
export function invalidateBudgetData(queryClient: QueryClient) {
  void queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "planning" &&
      (query.queryKey[2] === "budget" ||
        query.queryKey[2] === "financial-control"),
  });
}

export function useBudget(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.budget(eventId ?? ""),
    (service) => service.getBudget(eventId!),
    {
      enabled: !!eventId,
      // Budget is a hot, collaboratively-edited value shared across three
      // surfaces — never serve a cached value on remount, always refetch.
      staleTime: 0,
    },
  );
}

export function useUpsertBudget(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: UpsertBudgetPayload) =>
      service.upsertBudget(eventId!, payload),
    {
      // The canonical budget mirrors back onto the Event's planning fields
      // server-side, so refresh the event blueprint + dashboard snapshot
      // that feed the Overview hero and Event-details form defaults too.
      invalidateQueries: () => [
        queryKeyRegistry.events.all,
        queryKeyRegistry.corporate.all,
      ],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

export function useAddBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: AddBudgetLinePayload) =>
      service.addLine(eventId!, payload),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

export function useUpdateBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      variables: { lineId: string; payload: UpdateBudgetLinePayload },
    ) => service.updateLine(eventId!, variables.lineId, variables.payload),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

export function useRemoveBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, lineId: string) => service.removeLine(eventId!, lineId),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}
