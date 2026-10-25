"use client";

import type { BudgetEstimateService } from "@/features/budgeting/services/budget-estimate.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  BudgetEstimateDraft,
  ResolveUncataloguedPayload,
} from "@eventorch/api/contracts/budget-estimate";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<BudgetEstimateService>(
    dependencies.BUDGET_ESTIMATE_SERVICE,
  );

/**
 * The estimate query shares the `["planning", <id>, "budget", ...]` shape, so
 * editing the given budget already refreshes it (its analysis depends on the
 * given figure). Invalidate every budget-shaped query so the estimate and the
 * headline stay in lock-step across the UUID and slug surfaces.
 *
 * Also refresh the Concept Approval summary (`["planning", <id>, "approvals",
 * "concept-summary"]`): the approved estimate is bundled into that package, so
 * approving or regenerating an estimate must invalidate the preview too — it is
 * keyed under `approvals`, not `budget`, so it would otherwise stay stale.
 */
function invalidateEstimate(queryClient: QueryClient) {
  void queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "planning" &&
      (query.queryKey[2] === "budget" ||
        (query.queryKey[2] === "approvals" &&
          query.queryKey[3] === "concept-summary")),
  });
}

export function useBudgetEstimate(eventId: string | undefined) {
  return useServiceQuery(
    budgetingQueryKeys.planning.budgetEstimate(eventId ?? ""),
    (service) => service.getEstimate(eventId!),
    {
      enabled: !!eventId,
      staleTime: 0,
    },
  );
}

export function useGenerateBudgetEstimate(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, contingencyRate?: number | null) =>
      service.generate(eventId!, contingencyRate),
    { onSuccess: () => invalidateEstimate(queryClient) },
  );
}

export function useUpdateBudgetEstimate(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, draft: BudgetEstimateDraft) => service.update(eventId!, draft),
    { onSuccess: () => invalidateEstimate(queryClient) },
  );
}

/**
 * Resolving an item changes the estimate's shape and unblocks acceptance, so
 * it invalidates the same surfaces an edit does.
 */
export function useResolveUncatalogued(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      variables: { itemId: string; payload: ResolveUncataloguedPayload },
    ) =>
      service.resolveUncatalogued(
        eventId!,
        variables.itemId,
        variables.payload,
      ),
    { onSuccess: () => invalidateEstimate(queryClient) },
  );
}

export function useApproveBudgetEstimate(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation((service) => service.approve(eventId!), {
    onSuccess: () => invalidateEstimate(queryClient),
  });
}

import { budgetingQueryKeys } from "@/features/budgeting/services/query-keys";
