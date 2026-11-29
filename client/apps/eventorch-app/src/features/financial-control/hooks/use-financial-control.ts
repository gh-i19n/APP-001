"use client";

import { invalidateBudgetData } from "@/features/budgeting/hooks/use-budget";
import type { FinancialControlService } from "@/features/financial-control/services/financial-control.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  CreateFinancialRecordPayload,
  FinancialRecordStatus,
} from "@eventorch/api/contracts/financial-control";
import { useQueryClient } from "@tanstack/react-query";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<FinancialControlService>(
    dependencies.FINANCIAL_CONTROL_SERVICE,
  );

export function useFinancialControl(eventId: string | undefined) {
  return useServiceQuery(
    financialControlQueryKeys.planning.financialControl(eventId ?? ""),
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
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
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
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
      ],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
import { financialControlQueryKeys } from "@/features/financial-control/services/query-keys";
