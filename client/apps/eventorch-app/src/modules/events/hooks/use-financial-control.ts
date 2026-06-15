"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { FinancialControlService } from "../services/financial-control.service";
import type {
  CreateFinancialRecordPayload,
  FinancialRecordStatus,
} from "../types/financial-control";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<FinancialControlService>(
    dependencies.FINANCIAL_CONTROL_SERVICE,
  );

export function useFinancialControl(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.financialControl(eventId ?? ""),
    (service) => service.getSnapshot(eventId!),
    { enabled: !!eventId },
  );
}

export function useCreateFinancialRecord(eventId: string | undefined) {
  return useServiceMutation(
    (service, payload: CreateFinancialRecordPayload) =>
      service.createRecord(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.financialControl(eventId ?? ""),
        queryKeyRegistry.planning.budget(eventId ?? ""),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useUpdateFinancialRecordStatus(eventId: string | undefined) {
  return useServiceMutation(
    (service, variables: { recordId: string; status: FinancialRecordStatus }) =>
      service.updateStatus(eventId!, variables.recordId, variables.status),
    {
      invalidateQueries: () => [
        queryKeyRegistry.planning.financialControl(eventId ?? ""),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}
