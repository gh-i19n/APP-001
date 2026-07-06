"use client";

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

export function useBudget(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.budget(eventId ?? ""),
    (service) => service.getBudget(eventId!),
    { enabled: !!eventId },
  );
}

export function useUpsertBudget(eventId: string | undefined) {
  return useServiceMutation(
    (service, payload: UpsertBudgetPayload) =>
      service.upsertBudget(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.budget(eventId ?? ""),
      ],
    },
  );
}

export function useAddBudgetLine(eventId: string | undefined) {
  return useServiceMutation(
    (service, payload: AddBudgetLinePayload) =>
      service.addLine(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.budget(eventId ?? ""),
      ],
    },
  );
}

export function useUpdateBudgetLine(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      variables: { lineId: string; payload: UpdateBudgetLinePayload },
    ) => service.updateLine(eventId!, variables.lineId, variables.payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.budget(eventId ?? ""),
      ],
    },
  );
}

export function useRemoveBudgetLine(eventId: string | undefined) {
  return useServiceMutation(
    (service, lineId: string) => service.removeLine(eventId!, lineId),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.budget(eventId ?? ""),
      ],
    },
  );
}
