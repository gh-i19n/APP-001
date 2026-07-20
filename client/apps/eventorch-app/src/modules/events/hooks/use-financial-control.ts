"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { FinancialControlService } from "../services/financial-control.service";
import type {
  CreateFinancialRecordPayload,
  FinancialRecordStatus,
} from "../types/financial-control";
import { invalidateBudgetData } from "./use-budget";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<FinancialControlService>(
    dependencies.FINANCIAL_CONTROL_SERVICE,
  );

export function useFinancialControl(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.financialControl(eventId ?? ""),
    (service) => service.getSnapshot(eventId!),
    { enabled: !!eventId, staleTime: 0 },
  );
}

export function useCreateFinancialRecord(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: CreateFinancialRecordPayload) =>
      service.createRecord(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

export function useUpdateFinancialRecordStatus(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, variables: { recordId: string; status: FinancialRecordStatus }) =>
      service.updateStatus(eventId!, variables.recordId, variables.status),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}
