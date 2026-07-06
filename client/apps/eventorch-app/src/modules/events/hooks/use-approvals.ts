"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { ApprovalService } from "../services/approval.service";
import type {
  CreateApprovalPayload,
  SendApprovalPayload,
} from "../types/approval";

const { useServiceMutation } = createServiceHooks<ApprovalService>(
  dependencies.APPROVAL_SERVICE,
);

export function useCreateApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (service, payload: CreateApprovalPayload) =>
      service.create(eventId!, payload),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.approvals(eventId)] : [],
    },
  );
}

export function useSendApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly approvalId: string;
        readonly payload?: SendApprovalPayload;
      },
    ) => service.send(eventId!, input.approvalId, input.payload),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.approvals(eventId)] : [],
    },
  );
}
